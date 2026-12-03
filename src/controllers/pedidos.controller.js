import { ErrorPedido, crearPedido, listarPedidos, cambiarEstado } from '../services/pedidos.service.js';

const responderError = (res, error) => {
  if (error instanceof ErrorPedido) {
    return res.status(error.status).json({ ok: false, message: error.message });
  }
  console.error('Error en pedidos:', error);
  return res.status(500).json({ ok: false, message: 'Error Interno del Servidor' });
};

const crear = async (req, res) => {
  try {
    const payload = await crearPedido(req.body, req.user);
    res.status(201).json({ message: 'Pedido registrado', payload });
  } catch (error) {
    responderError(res, error);
  }
};

const listar = async (req, res) => {
  try {
    const payload = await listarPedidos({ estado: req.query.estado, limite: req.query.limite });
    res.status(200).json({ message: 'Lista de pedidos', payload });
  } catch (error) {
    responderError(res, error);
  }
};

const actualizarEstado = async (req, res) => {
  try {
    const payload = await cambiarEstado(req.params.codigo, req.body?.estado);
    res.status(200).json({ message: 'Estado actualizado', payload });
  } catch (error) {
    responderError(res, error);
  }
};

export default { crear, listar, actualizarEstado };
