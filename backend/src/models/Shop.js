import { Schema, model } from 'mongoose';

const paise = {
  type: Number,
  required: true,
  min: 1,
  validate: { validator: Number.isInteger, message: 'Rates are whole paise' },
};

const shopSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    location: { type: String, required: true, trim: true, maxlength: 120 },
    isOpen: { type: Boolean, default: true },
    closedByAdmin: { type: Boolean, default: false }, // then the shopkeeper cannot open it
    maxWaitingOrders: { type: Number, default: 20, min: 1, max: 200 },
    waitingCount: { type: Number, default: 0, min: 0 }, // Pending + Printing, only with an order
    nextTokenNumber: { type: Number, default: 1, min: 1 }, // only goes up
    avgMinutesPerOrder: { type: Number, default: 3, min: 1, max: 60 }, // for "About 12 min"
    pricing: { bwPerPagePaise: paise, colorPerPagePaise: paise },
    supports: {
      color: { type: Boolean, default: true },
      duplex: { type: Boolean, default: false },
    },
  },
  { timestamps: true },
);

shopSchema.index({ isOpen: 1, location: 1 });

export const Shop = model('Shop', shopSchema);
