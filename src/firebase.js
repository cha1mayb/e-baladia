import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBsxDm3dgtJBePF7_IrQelPLBMmsh34iUg",
  authDomain: "e-baladia.firebaseapp.com",
  projectId: "e-baladia",
  storageBucket: "e-baladia.firebasestorage.app",
  messagingSenderId: "784478889240",
  appId: "1:784478889240:web:06ff2d8e6fc95de1052a6d",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);