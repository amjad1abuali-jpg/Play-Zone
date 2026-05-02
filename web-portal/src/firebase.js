import { initializeApp } from 'firebase/app';
import { getStorage } from 'firebase/storage';
const firebaseConfig = {
    apiKey: "AIzaSyC5dNzdPwUCXMhjkx02PlKAC3L_37hXp20",
    authDomain: "sport-zone-3231b.firebaseapp.com",
    projectId: "sport-zone-3231b",
    storageBucket: "sport-zone-3231b.firebasestorage.app",
    messagingSenderId: "824790496124",
    appId: "1:824790496124:web:5023fa7b37f16dd016aaf9",
    measurementId: "G-MSH52DXXVG"
};
const app = initializeApp(firebaseConfig);
export const storage = getStorage(app);