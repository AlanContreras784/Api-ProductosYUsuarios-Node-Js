// Conexión "de administrador" a Firestore (firebase-admin).
// A diferencia de firebase.productos.js (que usa las claves públicas y depende de las reglas de Firestore),
// esta conexión usa una cuenta de servicio: solo la tiene el servidor, y por eso los pedidos pueden quedar
// protegidos con reglas cerradas (nadie desde el navegador puede leerlos ni escribirlos).
import 'dotenv/config';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// La cuenta de servicio llega en la variable FIREBASE_SERVICE_ACCOUNT, como JSON o codificada en base64
function leerCredenciales() {
  const crudo = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!crudo) {
    throw new Error("Falta la variable de entorno FIREBASE_SERVICE_ACCOUNT");
  }
  const texto = crudo.trim().startsWith('{')
    ? crudo
    : Buffer.from(crudo, 'base64').toString('utf8');
  return JSON.parse(texto);
}

// Se conecta recién cuando hace falta: si la variable no está, el resto de la API (productos, login) sigue funcionando
export function getDbAdmin() {
  const app = getApps()[0] ?? initializeApp({ credential: cert(leerCredenciales()) });
  return getFirestore(app);
}
