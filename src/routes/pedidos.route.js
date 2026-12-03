import { Router } from 'express';
import pedidosController from '../controllers/pedidos.controller.js';
import { authentication } from '../middleware/authentication.js';
import { authOpcional, soloAdmin, limitarPedidos } from '../middleware/pedidos.middleware.js';

const router = Router();

// Cualquier cliente puede registrar un pedido (si está logueado, se guarda su email)
router.post('/pedidos', limitarPedidos(), authOpcional, pedidosController.crear);

// Solo el administrador puede ver los pedidos y cambiarles el estado
router.get('/pedidos', authentication, soloAdmin, pedidosController.listar);
router.patch('/pedidos/:codigo', authentication, soloAdmin, pedidosController.actualizarEstado);

export default router;
