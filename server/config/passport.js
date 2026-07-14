const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const User = require('../models/User');

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: `${process.env.SERVER_URL || 'http://localhost:5000'}/api/auth/google/callback`,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        let user = await User.findOne({ googleId: profile.id });

        if (!user) {
          // Check if email exists → link accounts
          user = await User.findOne({ email: profile.emails[0].value });
          if (user) {
            user.googleId = profile.id;
            user.oauthProvider = 'google';
            if (!user.avatar) user.avatar = profile.photos[0]?.value;
            await user.save();
          } else {
            // New user via Google
            const baseUsername = profile.displayName.replace(/\s+/g, '').toLowerCase();
            let username = baseUsername;
            let count = 1;
            while (await User.findOne({ username })) {
              username = `${baseUsername}${count++}`;
            }

            user = await User.create({
              googleId: profile.id,
              oauthProvider: 'google',
              email: profile.emails[0].value,
              username,
              avatar: profile.photos[0]?.value || '',
              isVerified: true,
            });
          }
        }

        done(null, user);
      } catch (err) {
        done(err, null);
      }
    }
  )
);

module.exports = passport;
