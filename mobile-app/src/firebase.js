import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
const firebaseConfig = {
    apiKey: "AIzaSyC5dNzdPwUCXMhjkx02PlKAC3L_37hXp20",
    authDomain: "sport-zone-3231b.firebaseapp.com",
    projectId: "sport-zone-3231b",
    storageBucket: "sport-zone-3231b.firebasestorage.app",
    messagingSenderId: "824790496124",
    appId: "1:824790496124:web:5023fa7b37f16dd016aaf9",
};
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const db = getFirestore(app);