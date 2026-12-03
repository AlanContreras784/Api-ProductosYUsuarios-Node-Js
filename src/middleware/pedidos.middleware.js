import jwt from 'jsonwebtoken';
import 'dotenv/config';

// Si viene un token válido, guarda el usuario en req.user. Si no viene (o es inválido), sigue como visitante.
export const authOpcional = (req, res, next) => {
  try {
    const token = req.headers['authorization']?.split(' ')[1];
    if (token) req.user = jwt.verify(token, process.env.JWT_SECRET_KEY);
  } catch {
    // token vencido o inválido: se trata como visitante
  }
  next();
};

// Deja pasar solo al administrador (el mismo email de FIREBASE_ADMIN_EMAIL que usa el login).
// Va después de "authentication", que es el que completa req.user.
export const soloAdmin = (req, res, next) => {
  const admin = process.env.FIREBASE_ADMIN_EMAIL;
  if (admin && req.user?.email === admin) return next();
  return res.status(403).json({ ok: false, message: 'Solo el administrador puede ver los pedidos.' });
};

// Límite simple por IP: evita que alguien llene la base de pedidos falsos.
// Ojo: en Vercel cada instancia lleva su propia cuenta, así que es una protección básica, no absoluta.
export const limitarPedidos = (maximo = 10, ventanaMs = 10 * 60 * 1000) => {
  const registros = new Map();

  return (req, res, next) => {
    const ahora = Date.now();
    const recientes = (registros.get(req.ip) ?? []).filter((momento) => ahora - momento < ventanaMs);

    if (recientes.length >= maximo) {
      return res.status(429).json({ ok: false, message: 'Demasiados pedidos seguidos. Probá de nuevo en unos minutos.' });
    }

    recientes.push(ahora);
    registros.set(req.ip, recientes);
    if (registros.size > 5000) registros.clear();   // para que no crezca sin límite
    next();
  };
};
