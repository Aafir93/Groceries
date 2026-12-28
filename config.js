// ============================================================
//  Family Groceries — configuration
// ============================================================
//  1. Create a Firebase project (see README.md).
//  2. In Firebase: Project settings > Your apps > Web app,
//     then copy the firebaseConfig values over the placeholders
//     below, keeping the quotes.
//  3. Set familyId to the ID of your family document in
//     Firestore (for example "our-family").
//
//  While the placeholders below are unchanged, the app runs in
//  DEMO MODE on this device only (localStorage), so you can try
//  it before setting Firebase up. Demo data is NOT shared.
// ============================================================

window.FAMILY_GROCERIES_CONFIG = {
  // The document ID under the "families" collection in Firestore.
  familyId: "our-family",

  // Paste your Firebase web config here:
  firebase: {
    apiKey: "AIzaSyCyujwIIxpYfPoPAffzBAHUb8vDRlA4iGM",
    authDomain: "family-groceries-704cf.firebaseapp.com",
    projectId: "family-groceries-704cf",
    storageBucket: "family-groceries-704cf.firebasestorage.app",
    messagingSenderId: "882394861758",
    appId: "1:882394861758:web:7fe3e8ec53a894b5d00eef"
  }
};
