import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/auth-context";
import { Link } from "react-router-dom";
import {
  PaperAirplaneIcon,
  MagnifyingGlassIcon,
  BanknotesIcon,
  CheckCircleIcon,
  InformationCircleIcon,
  XCircleIcon,
} from "@heroicons/react/24/solid";
import { ChatBubbleLeftRightIcon } from "@heroicons/react/24/outline";
import { useSocket } from "../context/socket-context";
import MakeOfferModal from "../components/MakeOfferModal";
import toast from "react-hot-toast";
import { getImageUrl } from "../utils/imageUrl";
import type { OfferPayload } from "@feriyo/shared";

type ChatListItem = {
  listingId: string;
  sellerId: string;
  chatId: string;
  createdAt: Date;
  buyerId: string;
  listing: {
    listingId: string;
    title: string;
    price: number;
    imageUrls: string[];
    status: string;
  };
  buyer: {
    username: string;
    avatarUrl: string | null;
  };
  seller: {
    username: string;
    avatarUrl: string | null;
  };
};

type ChatData = {
  listingId: string;
  sellerId: string;
  chatId: string;
  createdAt: Date;
  buyerId: string;
  listing: {
    listingId: string;
    title: string;
    price: number;
    imageUrls: string[];
    status: string;
    soldChatId: string | null;
  };
  buyer: {
    userId: string;
    username: string;
    avatarUrl: string | null;
  };
  seller: {
    userId: string;
    username: string;
    avatarUrl: string | null;
  };
  offer: OfferPayload | null;
};

type ListingUpdatedPayload = {
  listingId: string;
  status: "available" | "pending" | "sold";
  soldChatId: string | null;
};

type MessageType =
  | "user"
  | "offer_made"
  | "offer_accepted"
  | "offer_rejected"
  | "offer_cancelled";

type Message = {
  messageId: string;
  chatId: string;
  senderId: string;
  content: string | null;
  messageType: MessageType;
  createdAt: Date;
};

type newMessageObj = {
  message: string;
  chatId: string;
};

function Chats() {
  const { chatId } = useParams();
  const [chatList, setChatList] = useState<ChatListItem[]>([]);
  const [chatData, setChatData] = useState<ChatData | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOfferSubmitting, setIsOfferSubmitting] = useState(false);
  const [pendingOfferStatus, setPendingOfferStatus] = useState<
    "accepted" | "rejected" | "cancelled" | null
  >(null);
  const { socket, isConnected } = useSocket();
  const messageInputRef = useRef<HTMLInputElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const auth = useAuth();
  const [isMakeModalOfferOpen, setIsMakeModalOfferOpen] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);

  const formatTime = (value: string | Date) => {
    if (!value) return "N/A";

    return new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kathmandu",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(value));
  };
  const navigate = useNavigate();

  const BASE_URL: string = import.meta.env.VITE_BASE_BACKEND_URL;

  useEffect(() => {
    if (!auth.isAuthLoading && auth.accessToken) {
      async function fetchChatList() {
        setIsLoading(true);
        const endPoint = `api/chats`;
        const url = new URL(endPoint, BASE_URL);
        try {
          const response = await fetch(url, {
            method: "GET",
            credentials: "include",
            headers: {
              Authorization: `Bearer ${auth.accessToken}`,
            },
          });
          const result = await response.json();
          if (!response.ok) {
            toast.error(result.message || "Failed to load chats");
            return;
          }
          setChatList(result.data?.chatList ?? []);
        } catch {
          toast.error("Failed to load chats");
        } finally {
          setIsLoading(false);
        }
      }
      fetchChatList();
    }
  }, [auth.accessToken, auth.isAuthLoading, auth.user, BASE_URL]);

  useEffect(() => {
    if (auth.isAuthLoading || !auth.user || !chatId || !auth.accessToken)
      return;
    let isCancelled = false;

    async function fetchChatData() {
      const url = new URL(`api/chats/${chatId}`, BASE_URL);

      try {
        const response = await fetch(url, {
          method: "GET",
          credentials: "include",
          headers: {
            Authorization: `Bearer ${auth.accessToken}`,
          },
        });
        const result = await response.json();
        if (isCancelled) return;
        if (!response.ok) {
          toast.error(result.message || "Failed to load chat");
          navigate("/chats", { replace: true });
          return;
        }
        setChatData(result.data.chatData);
        setMessages(result.data.messages);
      } catch {
        if (!isCancelled) {
          toast.error("Failed to load chat");
        }
      } finally {
        setIsLoading(false);
      }
    }

    fetchChatData();
    return () => {
      isCancelled = true;
    };
  }, [BASE_URL, auth.accessToken, auth.isAuthLoading, auth.user, chatId]);

  useEffect(() => {
    if (isLoading) return;
    const container = messagesContainerRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [messages, chatId, isLoading]);

  const isChatLoaded = chatData?.chatId === chatId;

  useEffect(() => {
    if (!socket || !isConnected || !chatId || !isChatLoaded) return;

    socket.emit("joinRoom", { roomId: chatId });

    return () => {
      socket.emit("leaveRoom", { roomId: chatId });
    };
  }, [socket, isConnected, chatId, isChatLoaded]);

  function handleSendMessage(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!socket || !isConnected || !chatId) {
      toast.error("Not connected to chat");
      return;
    }
    if (messageInputRef.current) {
      const message = messageInputRef.current.value;
      if (message.trim()) {
        const newMessageData: newMessageObj = {
          message,
          chatId,
        };
        socket.emit("newMessage", newMessageData);
        messageInputRef.current.value = "";
      }
    }
  }

  useEffect(() => {
    if (!socket || !isConnected) {
      return;
    }

    const handleNewMessage = (newMessageObj: Message) => {
      if (newMessageObj.chatId !== chatId) return;
      setMessages((prev) => [...prev, newMessageObj]);
    };

    const handleSocketError = (message: string) => {
      toast.error(message || "Chat connection error");
    };

    const handleOfferUpdate = (offer: OfferPayload) => {
      if (offer.chatId !== chatId) return;
      setChatData((prev) =>
        prev
          ? {
              ...prev,
              offer: offer.status === "pending" ? offer : null,
            }
          : prev,
      );
    };

    const handleListingUpdate = (listingUpdate: ListingUpdatedPayload) => {
      setChatData((prev) =>
        prev && prev.listing.listingId === listingUpdate.listingId
          ? {
              ...prev,
              listing: {
                ...prev.listing,
                status: listingUpdate.status,
                soldChatId: listingUpdate.soldChatId,
              },
            }
          : prev,
      );
    };

    socket.on("newMessage", handleNewMessage);
    socket.on("errorMessage", handleSocketError);
    socket.on("offerUpdated", handleOfferUpdate);
    socket.on("listingUpdated", handleListingUpdate);

    return () => {
      socket.off("newMessage", handleNewMessage);
      socket.off("errorMessage", handleSocketError);
      socket.off("offerUpdated", handleOfferUpdate);
      socket.off("listingUpdated", handleListingUpdate);
    };
  }, [socket, isConnected, chatId]);

  async function handleUpdateOfferStatus(
    offerId: string,
    status: "accepted" | "rejected" | "cancelled",
  ) {
    setIsOfferSubmitting(true);
    setPendingOfferStatus(status);
    const url = new URL(`api/offers/${offerId}/status`, BASE_URL);

    try {
      const response = await fetch(url, {
        method: "PATCH",
        credentials: "include",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        toast.error(errorData.message || `Failed to ${status} offer`);
        return;
      }

      const result = await response.json();
      toast.success(result.message || `Offer ${status} successfully`);
    } catch {
      toast.error("Something went wrong");
    } finally {
      setIsOfferSubmitting(false);
      setPendingOfferStatus(null);
    }
  }

  async function handleMakeOffer(
    e: React.SubmitEvent<HTMLFormElement>,
    price: number,
  ) {
    e.preventDefault();
    setIsOfferSubmitting(true);
    setPriceError(null);

    if (!chatData || !chatId) {
      setPriceError("Chat is still loading");
      setIsOfferSubmitting(false);
      return;
    }
    if (price === undefined || isNaN(price) || !Number.isInteger(price)) {
      setPriceError("Please enter a valid whole number price");
      setIsOfferSubmitting(false);
      return;
    }
    if (price <= 0) {
      setPriceError("Price must be greater than 0");
      setIsOfferSubmitting(false);
      return;
    }

    const url = new URL(`api/listings/${chatData.listingId}/offer`, BASE_URL);

    try {
      const response = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chatId,
          price,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();

        if (response.status === 400 || response.status === 422) {
          const message = errorData.message || "Invalid offer details";
          setPriceError(message);
          toast.error(message);
          return;
        }

        if (response.status === 409) {
          toast.error(
            errorData.message || "You already made an offer on this listing",
          );
          return;
        }

        if (response.status === 401) {
          toast.error("Your session expired. Please log in again.");
          return;
        }

        if (response.status >= 500) {
          toast.error("Server error. Please try again later.");
          return;
        }

        toast.error(errorData.message || "Failed to make offer");
        return;
      }

      const result = await response.json();
      toast.success(result.message || "Offer made successfully");

      setPriceError(null);
      setIsMakeModalOfferOpen(false);
    } catch (err) {
      if (err instanceof TypeError) {
        toast.error("Network error. Please check your connection.");
      } else {
        toast.error("Something went wrong. Please try again.");
      }
    } finally {
      setIsOfferSubmitting(false);
    }
  }

  if (!auth.isAuthLoading && !auth.user) {
    return <Navigate to="/login" replace />;
  }

  if (isLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2ACFCF]"></div>
        <span className="ml-3 text-[#6F767E]">Loading conversation...</span>
      </div>
    );
  }

  const activeOffer =
    chatData?.offer && chatData.offer.status === "pending"
      ? chatData.offer
      : null;

  return (
    <div className="flex h-full w-full bg-[#111111] overflow-hidden text-[#E5E5E5]">
      {/* Sidebar - Chat List */}
      <div className="w-80 border-r border-[#2A2A2A] flex flex-col bg-[#111111]">
        <div className="p-4 border-b border-[#2A2A2A]">
          <h1 className="text-xl font-bold mb-4">Messages</h1>
          <div className="relative">
            <MagnifyingGlassIcon className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6F767E]" />
            <input
              type="text"
              placeholder="Search messages..."
              className="w-full bg-[#181818] border border-[#2A2A2A] rounded-lg py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-[#414141] transition-all"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {chatList.map((chatListItem) => (
            <Link
              to={`/chats/${chatListItem.chatId}`}
              key={chatListItem.chatId}
              className="flex items-center gap-4 p-4 hover:bg-[#1A1A1A] cursor-pointer transition-all border-b border-[#222] group"
            >
              <div className="relative shrink-0">
                <img
                  src={
                    chatListItem.seller.username !== auth.user?.username
                      ? chatListItem.seller.avatarUrl
                        ? getImageUrl(chatListItem.seller.avatarUrl)
                        : `https://ui-avatars.com/api/?name=${encodeURIComponent(chatListItem.seller.username)}&background=4f46e5&color=fff&size=128`
                      : chatListItem.buyer.avatarUrl
                        ? getImageUrl(chatListItem.buyer.avatarUrl)
                        : `https://ui-avatars.com/api/?name=${encodeURIComponent(chatListItem.buyer.username)}&background=4f46e5&color=fff&size=128`
                  }
                  alt="Profile"
                  className="w-12 h-12 bg-[#2A2A2A] rounded-full object-cover border border-[#3A3A3A] group-hover:border-indigo-500 transition-colors"
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex flex-col">
                  <h3 className="font-bold text-[#F5F5F5] truncate text-[15px]">
                    {chatListItem.seller.username !== auth.user?.username
                      ? chatListItem.seller.username
                      : chatListItem.buyer.username}
                  </h3>

                  <div className="flex items-center gap-2 ">
                    <span className="text-sm text-[#8A8A8A] truncate max-w-37.5">
                      {chatListItem.listing.title}
                    </span>
                  </div>

                  <p className="text-xs text-[#555] truncate italic">
                    Click to view...
                  </p>
                </div>
              </div>

              <div className="shrink-0 ml-2">
                <div className="relative">
                  <img
                    src={getImageUrl(chatListItem.listing.imageUrls[0])}
                    alt="thumbnail"
                    className="w-14 h-14 rounded-lg object-cover border border-[#333] group-hover:brightness-110 transition-all"
                  />
                  <div className="absolute -bottom-1 -right-1 bg-[#1A1A1A] border border-[#333] rounded px-1">
                    <span className="text-[10px] font-bold text-white">
                      Rs. {chatListItem.listing.price || "N/A"}
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Main Chat Window */}
      {chatId ? (
        <div className="flex-1 min-h-0 flex flex-col bg-[#0D0D0D]">
          {chatData && chatData.chatId === chatId ? (
            <>
              {/* Chat Header */}
              <div className="p-4 border-b border-[#2A2A2A] flex items-center justify-between bg-[#111111]">
                <div className="flex items-center gap-3">
                  <img
                    src={
                      chatData.seller.username !== auth.user?.username
                        ? chatData.seller.avatarUrl
                          ? getImageUrl(chatData.seller.avatarUrl)
                          : `https://ui-avatars.com/api/?name=${encodeURIComponent(chatData.seller.username)}&background=4f46e5&color=fff&size=128`
                        : chatData.buyer.avatarUrl
                          ? getImageUrl(chatData.buyer.avatarUrl)
                          : `https://ui-avatars.com/api/?name=${encodeURIComponent(chatData.buyer.username)}&background=4f46e5&color=fff&size=128`
                    }
                    alt="Profile"
                    className="w-12 h-12 bg-[#2A2A2A] rounded-full flex items-center justify-center font-semibold text-lg border border-[#3A3A3A] object-cover"
                  />
                  <div>
                    <Link
                      to={`/users/${
                        chatData.seller.username !== auth.user?.username
                          ? chatData.seller.username
                          : chatData.buyer.username
                      }`}
                      className="font-semibold cursor-pointer"
                    >
                      {chatData.seller.username !== auth.user?.username
                        ? chatData.seller.username
                        : chatData.buyer.username}
                    </Link>
                  </div>
                </div>
                {/* link*/}
                <Link
                  to={`/listings/${chatData.listingId}`}
                  title="View Listing"
                  className="flex items-center gap-3 px-2 py-1 rounded-lg border border-[#333] hover:border-[#2ACFCF] transition-colors duration-200 group"
                >
                  {/* Price and Title Info */}
                  <div className="flex flex-col items-end min-w-0">
                    <span className="text-[10px] text-[#8A8A8A]">
                      {chatData.listing.title}
                    </span>
                    <span className="text-[11px] font-bold text-[#2ACFCF] leading-tight">
                      Rs. {chatData.listing.price?.toLocaleString() || "N/A"}
                    </span>
                  </div>

                  {/* Product Image */}
                  <div className="shrink-0">
                    <img
                      src={getImageUrl(chatData.listing.imageUrls[0])}
                      alt="listing thumbnail"
                      className="w-10 h-10 rounded-md object-cover border border-[#333] group-hover:border-[#2ACFCF]/50 transition-colors"
                    />
                  </div>
                </Link>
              </div>

              {/* Offer Banner or Sold Status */}
              {activeOffer ? (
                <div className="bg-[#1A1A1A] border-b border-[#2A2A2A] p-3 px-6 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-[#2ACFCF]/10 rounded-lg">
                      <BanknotesIcon className="w-5 h-5 text-[#2ACFCF]" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">
                        {activeOffer.proposedBy === auth.user?.userId
                          ? "You made an offer"
                          : `${activeOffer.proposedBy === chatData.buyer.userId ? chatData.buyer.username : chatData.seller.username} made an offer`}
                      </p>
                      <p className="text-xs text-[#2ACFCF] font-bold">
                        Rs. {activeOffer.price.toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeOffer.proposedBy === auth.user?.userId ? (
                      <button
                        disabled={isOfferSubmitting}
                        onClick={() =>
                          handleUpdateOfferStatus(
                            activeOffer.offerId,
                            "cancelled",
                          )
                        }
                        className="px-4 py-1.5 bg-[#2A2A2A] hover:bg-[#3A3A3A] text-xs font-bold rounded-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {pendingOfferStatus === "cancelled" ? (
                          <span className="flex items-center justify-center gap-1.5">
                            <span className="animate-spin rounded-full h-3 w-3 border-b-2 border-[#E5E5E5]"></span>
                            Cancelling...
                          </span>
                        ) : (
                          "Cancel Offer"
                        )}
                      </button>
                    ) : (
                      <>
                        <button
                          disabled={isOfferSubmitting}
                          onClick={() =>
                            handleUpdateOfferStatus(
                              activeOffer.offerId,
                              "rejected",
                            )
                          }
                          className="px-4 py-1.5 bg-[#2A2A2A] hover:bg-[#3A3A3A] text-xs font-bold rounded-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {pendingOfferStatus === "rejected" ? (
                            <span className="flex items-center justify-center gap-1.5">
                              <span className="animate-spin rounded-full h-3 w-3 border-b-2 border-[#E5E5E5]"></span>
                              Rejecting...
                            </span>
                          ) : (
                            "Reject"
                          )}
                        </button>
                        <button
                          disabled={isOfferSubmitting}
                          onClick={() =>
                            handleUpdateOfferStatus(
                              activeOffer.offerId,
                              "accepted",
                            )
                          }
                          className="px-4 py-1.5 bg-[#2ACFCF] hover:bg-[#26BABA] text-[#111111] text-xs font-bold rounded-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {pendingOfferStatus === "accepted" ? (
                            <span className="flex items-center justify-center gap-1.5">
                              <span className="animate-spin rounded-full h-3 w-3 border-b-2 border-[#111111]"></span>
                              Accepting...
                            </span>
                          ) : (
                            "Accept"
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : chatData.listing.status === "sold" ? (
                <div className="bg-[#1A1A1A] border-b border-[#2A2A2A] p-3 px-6 flex items-center justify-center gap-2">
                  <CheckCircleIcon
                    className={`w-5 h-5 ${
                      chatData.listing.soldChatId === chatId
                        ? "text-green-500"
                        : "text-[#6F767E]"
                    }`}
                  />
                  <span
                    className={`text-sm font-bold uppercase tracking-wider ${
                      chatData.listing.soldChatId === chatId
                        ? "text-green-500"
                        : "text-[#A1A1A1]"
                    }`}
                  >
                    {chatData.listing.soldChatId === chatId
                      ? "Item Sold"
                      : "Item sold to another buyer"}
                  </span>
                </div>
              ) : null}

              {/* Messages Area */}
              <div
                ref={messagesContainerRef}
                className="flex-1 min-h-0 overflow-y-auto p-6 custom-scrollbar"
              >
                <div className="flex min-h-full flex-col justify-end gap-4">
                  {messages.map((msg) => {
                    const isSystemMessage = msg.messageType !== "user";

                    if (isSystemMessage) {
                      const systemMessageStyle =
                        msg.messageType === "offer_made"
                          ? "border-[#3A3A3A] text-[#8A8A8A]"
                          : msg.messageType === "offer_accepted"
                            ? "bg-green-500/10 text-green-500 border-green-500/20"
                            : msg.messageType === "offer_rejected"
                              ? "bg-red-500/10 text-red-500 border-red-500/20"
                              : "bg-[#2A2A2A] text-[#8A8A8A] border-[#3A3A3A]";

                      const SystemMessageIcon =
                        msg.messageType === "offer_made"
                          ? InformationCircleIcon
                          : msg.messageType === "offer_accepted"
                            ? CheckCircleIcon
                            : XCircleIcon;

                      return (
                        <div
                          key={msg.messageId}
                          className="flex justify-center my-2"
                        >
                          <span
                            className={`inline-flex items-center gap-1.5 px-4 py-1 rounded-full text-[11px] border transition-colors ${systemMessageStyle}`}
                          >
                            <SystemMessageIcon className="w-3.5 h-3.5 shrink-0" />
                            {msg.content}
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={msg.messageId}
                        className={`flex ${msg.senderId === auth.user?.userId ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[70%] rounded-2xl p-3 px-4 text-sm shadow-sm ${
                            msg.senderId === auth.user?.userId
                              ? "bg-[#2ACFCF] text-[#111111] rounded-tr-none font-medium"
                              : "bg-[#2A2A2A] text-[#E5E5E5] rounded-tl-none border border-[#3A3A3A]"
                          }`}
                        >
                          <p>{msg.content}</p>
                          <span
                            className={`text-[10px] block mt-1.5 ${
                              msg.senderId === auth.user?.userId
                                ? "text-[#111111]/70"
                                : "text-[#6F767E]"
                            }`}
                          >
                            {formatTime(msg.createdAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Input Area */}
              <form
                onSubmit={handleSendMessage}
                className="flex gap-3 p-4 bg-[#111111] border-t border-[#2A2A2A]"
              >
                <button
                  type="button"
                  title={
                    chatData.listing.status === "sold"
                      ? "Item already sold"
                      : activeOffer
                        ? "Pending offer exists"
                        : "Make offer"
                  }
                  disabled={
                    chatData.listing.status === "sold" || activeOffer !== null
                  }
                  className={`p-2 rounded-lg transition-all active:scale-95 group cursor-pointer ${
                    chatData.listing.status === "sold" || activeOffer !== null
                      ? "bg-[#2A2A2A] cursor-not-allowed opacity-50"
                      : "bg-[#2ACFCF] hover:bg-[#26BABA]"
                  }`}
                  onClick={() => setIsMakeModalOfferOpen(true)}
                >
                  <BanknotesIcon
                    className={`w-5 h-5 ${
                      chatData.listing.status === "sold" || activeOffer !== null
                        ? "text-[#6F767E]"
                        : "text-[#111111]"
                    }`}
                  />
                </button>
                <input
                  type="text"
                  placeholder="Write a message..."
                  ref={messageInputRef}
                  className="w-full bg-[#181818] border border-[#2A2A2A]
                  rounded-xl px-4 py-2.5 focus-within:border-[#414141] transition-all placeholder:text-[#6F767E] focus:outline-none"
                />

                <button
                  type="submit"
                  title="Send"
                  className="p-2 bg-[#2ACFCF] hover:bg-[#26BABA] rounded-lg transition-all active:scale-95 group cursor-pointer"
                >
                  <PaperAirplaneIcon className="w-5 h-5 text-[#111111]" />
                </button>
              </form>
              <MakeOfferModal
                isModalOpen={isMakeModalOfferOpen}
                setIsModalOpen={setIsMakeModalOfferOpen}
                onConfirm={handleMakeOffer}
                isLoading={isOfferSubmitting}
                priceError={priceError}
                setPriceError={setPriceError}
              />
            </>
          ) : (
            /* Loading State */
            <div className="flex-1 flex items-center justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2ACFCF]"></div>
              <span className="ml-3 text-[#6F767E]">
                Loading conversation...
              </span>
            </div>
          )}
        </div>
      ) : (
        /* Empty State (No Chat Selected) */
        <div className="flex-1 flex flex-col bg-[#0D0D0D]">
          <div className="flex flex-col h-full w-full items-center justify-center gap-3">
            <ChatBubbleLeftRightIcon className="w-20 h-20 text-[#2A2A2A]" />
            <h3 className="text-4xl font-bold">Messages</h3>
            <p className="text-xl text-[#6F767E]">Your messages appear here.</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default Chats;
