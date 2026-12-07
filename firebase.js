// Capa de acceso a Firebase (Auth + Firestore). Todo el CRUD pasa por acá.
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getFirestore,collection,getDocs,addDoc,setDoc,updateDoc,deleteDoc,doc,getDoc} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {getAuth,signInWithEmailAndPassword,onAuthStateChanged,signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {firebaseConfig} from "./firebase-config.js";

export const configurado = !firebaseConfig.apiKey.startsWith("TU_");
const app = initializeApp(firebaseConfig), db = getFirestore(app), auth = getAuth(app);

export const login = (m,p)=>signInWithEmailAndPassword(auth,m,p);
export const logout = ()=>signOut(auth);
export const onAuth = cb=>onAuthStateChanged(auth,cb);

export async function list(col){const s=await getDocs(collection(db,col));return s.docs.map(d=>({id:d.id,...d.data()}))}
export async function add(col,data){return (await addDoc(collection(db,col),data)).id}
export const upd = (col,id,data)=>updateDoc(doc(db,col,id),data);
export const del = (col,id)=>deleteDoc(doc(db,col,id));
export async function getCfg(){const s=await getDoc(doc(db,"configuracion","general"));return s.exists()?s.data():{}}
export const setCfg = data=>setDoc(doc(db,"configuracion","general"),data,{merge:true});
