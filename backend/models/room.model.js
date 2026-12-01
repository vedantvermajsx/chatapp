import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema({
  groupAdmin: { type: String, required: true },
  groupName: { type: String, required: true, unique: true },
  groupDescription: { type: String, required: true },
  groupPic: { type: String, default: 'https://res.cloudinary.com/dfxi4ihfs/image/upload/w_200,h_200,c_fill/v1781261557/UI__15-1024-195514528_vf6uwo.avif' },
  groupMembers: { type: Array, default: [] },
  publicKey: { type: String, required: true },
  privateKey: { type: String, required: true },
  // Private groups are hidden from Explore/search and can only be joined
  // with a short-lived invite key held in the cache service.
  isPrivate: { type: Boolean, default: false },
  // Read-only rooms accept posts from the room admin (and global admins) only;
  // all other members can read but cannot send. Independent of isPrivate.
  readOnly: { type: Boolean, default: false },
  isDeleted: { type: Boolean, default: false }
}, { timestamps: true });

roomSchema.index({ isDeleted: 1, createdAt: -1 });
roomSchema.index({ groupAdmin: 1 });
roomSchema.index({ groupMembers: 1 });

export default mongoose.models.Room || mongoose.model('Room', roomSchema);
