// Import Firebase SDK
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';


const firebaseConfig = {
  apiKey: "AIzaSyA2AEpZyVgVq1Y-zM-F65O013uka1igpII",
  authDomain: "dermamatchfinal.firebaseapp.com",
  projectId: "dermamatchfinal",
  storageBucket: "dermamatchfinal.firebasestorage.app",
  messagingSenderId: "66356659949",
  appId: "1:66356659949:web:e1df27e9b85a95d9896ee4"
};

const app = initializeApp(firebaseConfig);

// Export initialized services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;