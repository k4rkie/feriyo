import { z } from "zod";

const MAX_FILE_SIZE = 5_242_880;
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const createListingSchema = z.object({
  title: z.string().trim().min(1, "Please enter the title"),
  description: z.string().max(1024, "Description too long"),
  price: z.coerce
    .number("Price must be a number")
    .int("Price must be a whole number")
    .min(1, "Please enter a price"),
  category: z.enum(
    ["electronics", "education", "fashion", "furniture", "vehicle", "others"],
    "Invalid option",
  ),
  condition: z.enum(["new", "good", "fair", "old"], "Invalid option"),
  locationName: z.string().trim().min(1, "Please enter the location"),
  listingImages: z
    .array(
      z
        .instanceof(File)
        .refine((file) => file.size <= MAX_FILE_SIZE, "Max image size is 5MB")
        .refine(
          (file) => ACCEPTED_IMAGE_TYPES.includes(file.type),
          "Only .jpg .png .webp allowed",
        ),
    )
    .min(1, "At least one image required")
    .max(5, "Maximum 5 images allowed"),
});

const editListingSchema = z.object({
  title: z.string().trim().min(1, "Please enter the title"),
  description: z.string().max(1024, "Description too long"),
  price: z.coerce
    .number("Price must be a number")
    .int("Price must be a whole number")
    .min(1, "Please enter a price"),
  category: z.enum(
    ["electronics", "education", "fashion", "furniture", "vehicle", "others"],
    "Invalid option",
  ),
  condition: z.enum(["new", "good", "fair", "old"], "Invalid option"),
  locationName: z.string().trim().min(1, "Please enter the location"),
  isSold: z.boolean("Value must be a boolean").default(false),
  newListingImages: z
    .array(
      z
        .instanceof(File)
        .refine((file) => file.size <= MAX_FILE_SIZE, "Max image size is 5MB")
        .refine(
          (file) => ACCEPTED_IMAGE_TYPES.includes(file.type),
          "Only .jpg .png .webp allowed",
        ),
    )
    .max(5, "Maximum 5 images allowed")
    .default([]),
  removedListingImages: z.array(z.string()).default([]),
});

export type createListingInput = z.infer<typeof createListingSchema>;
export type editListingInput = z.infer<typeof editListingSchema>;

export { createListingSchema, editListingSchema };
