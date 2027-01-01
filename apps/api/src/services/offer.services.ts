import { and, eq, inArray, ne } from "drizzle-orm";
import type { OfferPayload } from "@feriyo/shared";
import { db } from "../db/db.js";
import {
  offersTable,
  listingsTable,
  chatsTable,
  messagesTable,
} from "../db/schema.js";
import {
  NotFoundError,
  UnauthorizedError,
  BadRequestError,
} from "../errors/index.js";
import { Server } from "socket.io";

const updateOfferStatus = async (
  offerId: string,
  newStatus: "accepted" | "rejected" | "cancelled",
  userId: string,
) => {
  return db.transaction(async (tx) => {
    const [offer] = await tx
      .select()
      .from(offersTable)
      .where(eq(offersTable.offerId, offerId))
      .limit(1);

    if (!offer) {
      throw new NotFoundError("Offer not found");
    }

    if (offer.status !== "pending") {
      throw new BadRequestError(`Offer is already ${offer.status}`);
    }

    const [chat] = await tx
      .select()
      .from(chatsTable)
      .where(eq(chatsTable.chatId, offer.chatId))
      .limit(1);

    if (!chat) {
      throw new NotFoundError("Chat not found");
    }

    if (newStatus === "cancelled") {
      if (offer.proposedBy !== userId) {
        throw new UnauthorizedError("Only the proposer can cancel the offer");
      }
    } else {
      const otherPartyId =
        offer.proposedBy === chat.buyerId ? chat.sellerId : chat.buyerId;
      if (userId !== otherPartyId) {
        const action = newStatus === "accepted" ? "accept" : "reject";
        throw new UnauthorizedError(
          `Only the other party can ${action} the offer`,
        );
      }
    }

    const [updatedOffer] = await tx
      .update(offersTable)
      .set({ status: newStatus })
      .where(
        and(
          eq(offersTable.offerId, offerId),
          eq(offersTable.status, "pending"),
        ),
      )
      .returning();

    if (!updatedOffer) {
      throw new BadRequestError("Offer is no longer pending");
    }

    let rejectedOffers: (typeof offersTable.$inferSelect)[] = [];
    let listingChats: { chatId: string }[] = [];
    let listing: typeof listingsTable.$inferSelect | null = null;

    let messageContent = "";
    let messageType: "offer_accepted" | "offer_rejected" | "offer_cancelled";
    if (newStatus === "accepted") {
      messageContent = `Offer of Rs. ${offer.price} was accepted!`;
      messageType = "offer_accepted";
    } else if (newStatus === "rejected") {
      messageContent = `Offer of Rs. ${offer.price} was rejected.`;
      messageType = "offer_rejected";
    } else {
      messageContent = `Offer of Rs. ${offer.price} was cancelled.`;
      messageType = "offer_cancelled";
    }

    const [systemMessage] = await tx
      .insert(messagesTable)
      .values({
        chatId: offer.chatId,
        senderId: userId,
        content: messageContent,
        messageType,
      })
      .returning();

    if (newStatus === "accepted") {
      const [soldListing] = await tx
        .update(listingsTable)
        .set({ status: "sold", soldChatId: chat.chatId })
        .where(
          and(
            eq(listingsTable.listingId, chat.listingId),
            ne(listingsTable.status, "sold"),
          ),
        )
        .returning();

      if (!soldListing) {
        throw new BadRequestError("This item has already been sold");
      }
      listing = soldListing;

      listingChats = await tx
        .select({ chatId: chatsTable.chatId })
        .from(chatsTable)
        .where(eq(chatsTable.listingId, chat.listingId));

      rejectedOffers = await tx
        .select({
          offerId: offersTable.offerId,
          chatId: offersTable.chatId,
          proposedBy: offersTable.proposedBy,
          price: offersTable.price,
          status: offersTable.status,
          createdAt: offersTable.createdAt,
        })
        .from(offersTable)
        .innerJoin(chatsTable, eq(offersTable.chatId, chatsTable.chatId))
        .where(
          and(
            eq(chatsTable.listingId, chat.listingId),
            eq(offersTable.status, "pending"),
            ne(offersTable.offerId, offerId),
          ),
        );

      if (rejectedOffers.length > 0) {
        await tx
          .update(offersTable)
          .set({ status: "rejected" })
          .where(
            inArray(
              offersTable.offerId,
              rejectedOffers.map((offer) => offer.offerId),
            ),
          );

        rejectedOffers = rejectedOffers.map((offer) => ({
          ...offer,
          status: "rejected",
        }));
      }
    }

    return { updatedOffer, systemMessage, rejectedOffers, listingChats, listing };
  });
};

const toOfferPayload = (
  offer: typeof offersTable.$inferSelect,
): OfferPayload => ({
  offerId: offer.offerId,
  chatId: offer.chatId,
  proposedBy: offer.proposedBy,
  price: offer.price,
  status: offer.status,
  createdAt: offer.createdAt
    ? offer.createdAt.toISOString()
    : new Date().toISOString(),
});

const notifyOfferUpdate = (offer: OfferPayload, io: Server) => {
  io.to(offer.chatId).emit("offerUpdated", offer);
};

export { updateOfferStatus, toOfferPayload, notifyOfferUpdate };
