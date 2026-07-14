let admin = null;

// Lazily initialize Firebase Admin
const getAdmin = () => {
  if (admin) return admin;
  if (!process.env.FIREBASE_PROJECT_ID) return null;

  try {
    admin = require('firebase-admin');
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        }),
      });
    }
    return admin;
  } catch (err) {
    console.warn('Firebase init failed (push notifications disabled):', err.message);
    return null;
  }
};

exports.sendPush = async (fcmToken, { title, body, data = {} }) => {
  const fb = getAdmin();
  if (!fb || !fcmToken) return;

  try {
    await fb.messaging().send({
      token: fcmToken,
      notification: { title, body },
      data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
      android: { priority: 'high' },
      apns: { payload: { aps: { sound: 'default' } } },
    });
  } catch (err) {
    console.warn('Push notification failed:', err.message);
  }
};
