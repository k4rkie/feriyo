import { Request, Response, NextFunction } from "express";
import type { Server } from "socket.io";
import {
  createListing,
  deleteListing,
  editListing,
  getListingById,
  getListings,
  makeOffer,
  myListings,
} from "../services/listing.services.js";
import {
  createListingSchema,
  editListingSchema,
  getListingsQuerySchema,
  makeOfferSchema,
} from "../validators/listings.validator.js";
import {
  notifyOfferUpdate,
  toOfferPayload,
} from "../services/offer.services.js";

const getListingsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const query = getListingsQuerySchema.safeParse(req.query);

  if (!query.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid query parameters",
      data: null,
      error: query.error.flatten().fieldErrors,
    });
  }

  try {
    const { listingsWithUserInfo, totalCount, totalPages } = await getListings({
      category: query.data.category ?? "",
      search: query.data.search ?? "",
      page: query.data.page,
    });
    return res.status(200).json({
      success: true,
      message: "Listings fetched successfully",
      data: listingsWithUserInfo,
      meta: {
        totalCount,
        totalPages,
      },
      error: null,
    });
  } catch (error) {
    next(error);
  }
};

const createListingContorller = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const userId = req.user!.userId;
  const requestData = { ...req.body, listingImages: req.files };
  const result = createListingSchema.safeParse(requestData);

  if (!result.success) {
    const { fieldErrors } = result.error.flatten();
    return res.status(400).json({
      success: false,
      message: "Zod Validation Error",
      data: null,
      error: fieldErrors,
    });
  }
  try {
    const new_listing = await createListing(result.data, userId);
    return res.status(201).json({
      success: true,
      message: "New listing created",
      data: { new_listing },
      error: null,
    });
  } catch (error) {
    next(error);
  }
};

const getListingByIdController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const listingId = String(req.params.listingId);
    const listing = await getListingById(listingId);
    return res.status(200).json({
      success: true,
      message: "Listing fetched successfully",
      data: listing,
      error: null,
    });
  } catch (error) {
    next(error);
  }
};

const editListingController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const listingId = String(req.params.listingId);
  const userId = req.user!.userId;

  let removedListingImages = req.body.removedListingImages;
  if (!removedListingImages) {
    removedListingImages = [];
  } else if (typeof removedListingImages === "string") {
    removedListingImages = [removedListingImages];
  }
  req.body = { ...req.body, removedListingImages };

  const requestData = { ...req.body, newListingImages: req.files };
  const result = editListingSchema.safeParse(requestData);

  if (!result.success) {
    const { fieldErrors } = result.error.flatten();
    return res.status(400).json({
      success: false,
      message: "Validation Error",
      data: null,
      error: fieldErrors,
    });
  }
  try {
    const editedListing = await editListing(result.data, listingId, userId);
    return res.status(200).json({
      success: true,
      message: "Listing edited successfully",
      data: { editedListing },
      error: null,
    });
  } catch (error) {
    next(error);
  }
};

const deleteListingContorller = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const listingId = String(req.params.listingId);
  const userId = req.user!.userId;
  try {
    await deleteListing(listingId, userId);
    return res.status(200).json({
      success: true,
      message: "Listing deleted!",
      data: null,
      error: null,
    });
  } catch (error) {
    next(error);
  }
};

const getMyListings = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const userId = req.user?.userId;
  try {
    const listings = await myListings(userId!);

    return res.status(200).json({
      success: true,
      message: "Listings fetched successfully",
      data: listings,
      error: null,
    });
  } catch (error) {
    next(error);
  }
};

const makeOfferContoller = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const listingId = String(req.params.listingId);
  const userId = req.user!.userId;
  const io = req.app.get("io") as Server;

  const makeOfferDetail = makeOfferSchema.safeParse(req.body);
  if (!makeOfferDetail.success) {
    const { fieldErrors } = makeOfferDetail.error.flatten();
    return res.status(400).json({
      success: false,
      message: "Validation Error",
      data: null,
      error: fieldErrors,
    });
  }
  try {
    const { newOffer, systemMessage } = await makeOffer(
      makeOfferDetail.data,
      listingId,
      userId,
    );
    notifyOfferUpdate(toOfferPayload(newOffer), io);
    io.to(newOffer.chatId).emit("newMessage", systemMessage);
    return res.status(201).json({
      success: true,
      message: "Offer made successfully",
      data: newOffer,
      error: null,
    });
  } catch (error) {
    next(error);
  }
};

export {
  getListingsController,
  createListingContorller,
  getListingByIdController,
  editListingController,
  deleteListingContorller,
  getMyListings,
  makeOfferContoller,
};
