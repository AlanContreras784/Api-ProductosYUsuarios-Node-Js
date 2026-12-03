import { FieldValue } from 'firebase-admin/firestore';
import { getDbAdmin } from '../config/firebase.admin.js';

const pedidos = () => getDbAdmin().collection('pedidos');

// Busca varios productos por ID. Devuelve un Map: id -> datos del producto (o null si no existe)
export const obtenerProductos = async (ids) => {
  const db = getDbAdmin();
  const snaps = await db.getAll(...ids.map((id) => db.collection('productos').doc(id)));
  return new Map(snaps.map((snap, i) => [ids[i], snap.exists ? snap.data() : null]));
};

// El código del pedido es el ID del documento. "create" falla si ya existe (así no se pisa un pedido)
export const guardarPedido = (pedido) =>
  pedidos().doc(pedido.codigo).create({ ...pedido, creado: FieldValue.serverTimestamp() });

// Los más nuevos primero. La fecha se devuelve como texto ISO
export const listarPedidos = async ({ limite }) => {
  const snap = await pedidos().orderBy('creado', 'desc').limit(limite).get();
  return snap.docs.map((doc) => {
    const datos = doc.data();
    return {
      ...datos,
      creado: datos.creado?.toDate?.().toISOString() ?? null,
      actualizado: datos.actualizado?.toDate?.().toISOString() ?? null,
    };
  });
};

export const cambiarEstadoPedido = (codigo, estado) =>
  pedidos().doc(codigo).update({ estado, actualizado: FieldValue.serverTimestamp() });
