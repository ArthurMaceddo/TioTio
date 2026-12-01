import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware';
import { uploadPdf } from '../middlewares/upload.middleware';
import * as authCtrl from '../controllers/auth.controller';
import * as dashCtrl from '../controllers/dashboard.controller';
import * as vanCtrl from '../controllers/van.controller';
import * as escolaCtrl from '../controllers/escola.controller';
import * as alunoCtrl from '../controllers/aluno.controller';
import * as respCtrl from '../controllers/responsavel.controller';
import * as rotaCtrl from '../controllers/rota.controller';
import * as contratoCtrl from '../controllers/contrato.controller';
import * as gastoCtrl from '../controllers/gasto.controller';
import * as notifCtrl from '../controllers/notificacao.controller';

const router = Router();

// Auth pública
router.post('/auth/register', authCtrl.register);
router.post('/auth/login', authCtrl.login);

// Rotas protegidas
router.use(authMiddleware);

router.get('/auth/me', authCtrl.me);
router.get('/dashboard', dashCtrl.getDashboard);

// Vans
router.get('/vans', vanCtrl.listarVans);
router.post('/vans', vanCtrl.criarVan);
router.put('/vans/:id', vanCtrl.atualizarVan);
router.patch('/vans/:id/km', vanCtrl.atualizarKmVan);
router.delete('/vans/:id', vanCtrl.excluirVan);

// Escolas
router.get('/escolas', escolaCtrl.listarEscolas);
router.post('/escolas', escolaCtrl.criarEscola);
router.put('/escolas/:id', escolaCtrl.atualizarEscola);
router.delete('/escolas/:id', escolaCtrl.excluirEscola);

// Alunos
router.get('/alunos', alunoCtrl.listarAlunos);
router.post('/alunos', alunoCtrl.criarAluno);
router.put('/alunos/:id', alunoCtrl.atualizarAluno);
router.post('/alunos/:id/responsaveis', alunoCtrl.vincularResponsavel);
router.delete('/alunos/:id/responsaveis/:responsavelId', alunoCtrl.desvincularResponsavel);
router.delete('/alunos/:id', alunoCtrl.excluirAluno);

// Responsáveis
router.get('/responsaveis', respCtrl.listarResponsaveis);
router.post('/responsaveis', respCtrl.criarResponsavel);
router.put('/responsaveis/:id', respCtrl.atualizarResponsavel);
router.delete('/responsaveis/:id', respCtrl.excluirResponsavel);

// Rotas
router.get('/rotas', rotaCtrl.listarRotas);
router.post('/rotas', rotaCtrl.criarRota);
router.put('/rotas/:id', rotaCtrl.atualizarRota);
router.post('/rotas/:id/paradas', rotaCtrl.adicionarParadaRota);
router.patch('/rotas/:id/paradas/reordenar', rotaCtrl.reordenarParadasRota);
router.delete('/rotas/:id/paradas/:paradaId', rotaCtrl.removerParadaRota);
router.post('/rotas/:id/alunos', rotaCtrl.adicionarAlunoRota);
router.delete('/rotas/:id/alunos/:alunoId', rotaCtrl.removerAlunoRota);
router.delete('/rotas/:id', rotaCtrl.excluirRota);

// Contratos & Pagamentos
router.get('/contratos', contratoCtrl.listarContratos);
router.post('/contratos', uploadPdf.single('documento'), contratoCtrl.criarContrato);
router.put('/contratos/:id', uploadPdf.single('documento'), contratoCtrl.atualizarContrato);
router.delete('/contratos/:id/documento', contratoCtrl.removerDocumentoContrato);
router.delete('/contratos/:id', contratoCtrl.excluirContrato);
router.post('/contratos/:id/pagamentos', contratoCtrl.criarPagamento);
router.patch('/pagamentos/:pagamentoId/toggle', contratoCtrl.alternarStatusPagamento);

// Gastos
router.get('/gastos', gastoCtrl.listarGastos);
router.post('/gastos', gastoCtrl.criarGasto);
router.delete('/gastos/:id', gastoCtrl.excluirGasto);

// Notificações
router.get('/notificacoes', notifCtrl.listarNotificacoes);
router.patch('/notificacoes/:id/ler', notifCtrl.marcarComoLida);
router.patch('/notificacoes/ler-todas', notifCtrl.marcarTodasComoLidas);

export default router;
