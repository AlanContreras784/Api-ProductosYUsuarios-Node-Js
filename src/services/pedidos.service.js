import {
  obtenerProductos,
  guardarPedido,
  listarPedidos as listarEnBase,
  cambiarEstadoPedido,
} from '../models/pedidos.model.js';

// Error con el código HTTP que corresponde (400, 404, 409...)
export class ErrorPedido extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const ESTADOS = ['pendiente', 'confirmado', 'entregado', 'cancelado'];

const CODIGO = /^[A-HJ-NP-Z2-9]{6}$/;      // el mismo formato que genera el front
const ID_PRODUCTO = /^[A-Za-z0-9_-]{1,100}$/;

const redondear = (numero) => Math.round(numero * 100) / 100;

// Precio con descuento: misma cuenta que usa el front (src/utils/precios.js)
const precioFinal = (producto) => {
  const precio = Number(producto?.price) || 0;
  const descuento = Number(producto?.descuento);
  const valido = Number.isFinite(descuento) && descuento > 0 && descuento < 100;
  return valido ? redondear(precio * (1 - descuento / 100)) : precio;
};

// ---------- CREAR PEDIDO ----------
// Del cliente solo se toman: código, nombre, observaciones y, por producto, id + cantidad + color.
// Los nombres y los precios salen SIEMPRE de la base, así nadie puede falsear un total.
export async function crearPedido(cuerpo, usuario) {
  const { codigo, nombre, observaciones = '', productos, totalCliente } = cuerpo ?? {};

  if (typeof codigo !== 'string' || !CODIGO.test(codigo)) {
    throw new ErrorPedido(400, 'Código de pedido inválido.');
  }

  const nombreLimpio = typeof nombre === 'string' ? nombre.trim() : '';
  if (nombreLimpio.length < 2 || nombreLimpio.length > 80) {
    throw new ErrorPedido(400, 'El nombre debe tener entre 2 y 80 caracteres.');
  }

  const obsLimpias = typeof observaciones === 'string' ? observaciones.trim() : '';
  if (obsLimpias.length > 300) {
    throw new ErrorPedido(400, 'Las observaciones no pueden pasar los 300 caracteres.');
  }

  if (!Array.isArray(productos) || productos.length < 1 || productos.length > 40) {
    throw new ErrorPedido(400, 'El pedido debe tener entre 1 y 40 productos.');
  }

  const items = productos.map((item) => {
    const id = typeof item?.id === 'string' ? item.id.trim() : '';
    const cantidad = Number(item?.cantidad);
    const color = typeof item?.color === 'string' ? item.color.trim().slice(0, 40) : '';

    if (!ID_PRODUCTO.test(id)) throw new ErrorPedido(400, 'Producto inválido en el pedido.');
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 99) {
      throw new ErrorPedido(400, 'La cantidad de cada producto debe ser un número entre 1 y 99.');
    }
    return { id, cantidad, color };
  });

  // Datos reales de los productos
  const ids = [...new Set(items.map((item) => item.id))];
  const encontrados = await obtenerProductos(ids);

  const lineas = items.map((item) => {
    const producto = encontrados.get(item.id);
    if (!producto) throw new ErrorPedido(400, `El producto ${item.id} ya no está disponible.`);

    const precio = precioFinal(producto);
    if (!(precio > 0)) throw new ErrorPedido(400, `El producto ${item.id} no tiene un precio válido.`);

    return {
      id: item.id,
      nombre: String(producto.name ?? ''),
      color: item.color,
      cantidad: item.cantidad,
      precio,
      subtotal: redondear(precio * item.cantidad),
    };
  });

  const total = redondear(lineas.reduce((suma, linea) => suma + linea.subtotal, 0));
  const declarado = Number(totalCliente);
  const declaradoValido = Number.isFinite(declarado);

  const pedido = {
    codigo,
    nombre: nombreLimpio,
    observaciones: obsLimpias,
    productos: lineas,
    total,
    totalCliente: declaradoValido ? declarado : null,
    // true si el total que vio el cliente no coincide con el real (precio cambiado o intento de falsearlo)
    precioDiferente: declaradoValido ? Math.abs(declarado - total) > 0.01 : false,
    cantidadTotal: lineas.reduce((suma, linea) => suma + linea.cantidad, 0),
    estado: 'pendiente',
    usuario: usuario?.email ?? null,
    origen: 'web',
  };

  try {
    await guardarPedido(pedido);
  } catch (error) {
    // 6 = ALREADY_EXISTS (gRPC): ese código de pedido ya se usó
    if (error?.code === 6) throw new ErrorPedido(409, 'Ese pedido ya fue registrado.');
    throw error;
  }

  return { codigo, total, precioDiferente: pedido.precioDiferente };
}

// ---------- LISTAR (administrador) ----------
export async function listarPedidos({ estado, limite } = {}) {
  const tope = Math.min(Math.max(parseInt(limite, 10) || 50, 1), 200);
  const pedidos = await listarEnBase({ limite: tope });
  return estado ? pedidos.filter((pedido) => pedido.estado === estado) : pedidos;
}

// ---------- CAMBIAR ESTADO (administrador) ----------
export async function cambiarEstado(codigo, estado) {
  if (!CODIGO.test(codigo ?? '')) throw new ErrorPedido(400, 'Código de pedido inválido.');
  if (!ESTADOS.includes(estado)) {
    throw new ErrorPedido(400, `Estado inválido. Los posibles son: ${ESTADOS.join(', ')}.`);
  }

  try {
    await cambiarEstadoPedido(codigo, estado);
  } catch (error) {
    // 5 = NOT_FOUND (gRPC)
    if (error?.code === 5) throw new ErrorPedido(404, 'Pedido no encontrado.');
    throw error;
  }

  return { codigo, estado };
}
