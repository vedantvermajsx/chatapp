import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import userCacheClient from '../../database/userCacheClient.js';
import { handleAuthSuccess } from './auth.helper.js';
import { getDefaultAvatar } from '../../utils/getDefaultAvtar.js';
import transformCloudinaryUrl from '../../utils/transformCloudinaryUrl.js';
import { enqueueUserRegistration } from '../../utils/queueClient.js';
import User from '../../models/user.model.js';
import { isUsernameTaken } from './usernameTaken.js';
import { bloomFilter } from '../../utils/bloomFilterService.js';
import { usernameValidationError } from '../../utils/validators.js';
import { generateKeyPair, encryptPrivateKeyWithPassword } from '../../utils/keyCrypto.js';

const SALT_ROUNDS = 10;

export async function register(req, res) {
  try {
    const { username, email, password, gender, avatar, bio } = req.body;

    if(gender==undefined || gender<0 || gender>2){
      return res.status(400).json({message:"Invalid gender !"});
    }

    if (!username || !email || !password || gender === undefined) {
      return res
        .status(400)
        .json({ message: 'username, email, password and gender are required' });
    }

    if (password.length < 6 || password.length > 50) {
      return res.status(400).json({ message: 'Password must be between 6 and 50 characters' });
    }

    const usernameError = usernameValidationError(username);
    if (usernameError) {
      return res.status(400).json({ message: usernameError });
    }

    const trimmedEmail = email.trim().toLowerCase();
    
    if (await bloomFilter.emailMightContain(trimmedEmail)) {
      const emailExists = await User.exists({ email: trimmedEmail });
      if (emailExists) {
        return res.status(409).json({ message: `email is already taken` });
      }
    }

    const usernameTaken = await isUsernameTaken(username.trim());
    if (usernameTaken) {
      return res.status(409).json({ message: `username is already taken` });
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const userId = new mongoose.Types.ObjectId().toString();
    const resolvedAvatar = transformCloudinaryUrl(avatar) || getDefaultAvatar(gender);
    const { publicKey, privateKey } = generateKeyPair();
    const { encrypted: privateKeyEncrypted, salt: keySalt } = encryptPrivateKeyWithPassword(privateKey, password);

    const userData = {
      _id: userId,
      username: username.trim().toLowerCase(),
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      gender,
      avatar: resolvedAvatar,
      bio: bio || '',
      role: 'user',
      isOnline: true,
      lastSeen: new Date(),
      publicKey,
      privateKeyEncrypted,
      keySalt,
    };

    await userCacheClient.addUserToCache(userId, Promise.resolve({
      _id: userId,
      username: userData.username,
      avatar: userData.avatar,
      gender: userData.gender,
      role: userData.role,
      publicKey: userData.publicKey,
    }));

    enqueueUserRegistration(userData);

    await handleAuthSuccess(res, { _id: userId, ...userData }, 'user', privateKey);
  } catch (err) {
    console.error('[register] unexpected error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
}
