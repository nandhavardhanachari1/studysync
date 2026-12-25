import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { firebaseAuth } from '../config/firebaseAdmin.js';

const makeToken = id =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });

const userResponse = user => ({
  id: user._id,
  name: user.name,
  email: user.email || '',
  phoneNumber: user.phoneNumber || ''
});

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        message: 'Name, email and password are required'
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters'
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({
        message: 'An account with this email already exists'
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12)
    });

    res.status(201).json({
      token: makeToken(user._id),
      user: userResponse(user)
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email?.trim() || !password) {
      return res.status(400).json({
        message: 'Email and password are required'
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim()
    }).select('+password');

    if (!user || !user.password ||
        !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({
        message: 'Invalid email or password'
      });
    }

    res.json({
      token: makeToken(user._id),
      user: userResponse(user)
    });
  } catch (err) {
    next(err);
  }
}

export async function firebaseLogin(req, res, next) {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        message: 'Firebase ID token is required'
      });
    }

    const decoded = await firebaseAuth.verifyIdToken(idToken);

    const email = decoded.email?.toLowerCase().trim();
    const emailVerified = decoded.email_verified === true;
    const phoneNumber = decoded.phone_number;

    if ((!email || !emailVerified) && !phoneNumber) {
      return res.status(401).json({
        message: 'A verified email or phone number is required'
      });
    }

    let user = await User.findOne({ firebaseUid: decoded.uid });

    if (!user && email && emailVerified) {
      user = await User.findOne({ email });
    }

    if (!user && phoneNumber) {
      user = await User.findOne({ phoneNumber });
    }

    if (user) {
      if (user.firebaseUid && user.firebaseUid !== decoded.uid) {
        return res.status(409).json({
          message: 'This account is linked to another Firebase account'
        });
      }

      if (user.phoneNumber && phoneNumber &&
          user.phoneNumber !== phoneNumber) {
        return res.status(409).json({
          message: 'This phone number is linked to another account'
        });
      }

      user.firebaseUid = decoded.uid;

      if (phoneNumber) user.phoneNumber = phoneNumber;
      if (!user.email && email && emailVerified) user.email = email;
      if (decoded.name) user.name = decoded.name.trim().slice(0, 60);

      await user.save();
    } else {
      user = await User.create({
        name: decoded.name?.trim().slice(0, 60) ||
          phoneNumber || email.split('@')[0],
        ...(email && emailVerified ? { email } : {}),
        ...(phoneNumber ? { phoneNumber } : {}),
        firebaseUid: decoded.uid
      });
    }

    res.json({
      token: makeToken(user._id),
      user: userResponse(user)
    });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res, next) {
  try {
    const user = await User.findById(req.userId).select(
      'name email phoneNumber'
    );

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    res.json({ user: userResponse(user) });
  } catch (err) {
    next(err);
  }
}
