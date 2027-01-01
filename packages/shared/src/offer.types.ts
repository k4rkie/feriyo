export type OfferStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "cancelled"
  | "expired";

export type OfferPayload = {
  offerId: string;
  chatId: string;
  proposedBy: string;
  price: number;
  status: OfferStatus;
  createdAt: string;
};
