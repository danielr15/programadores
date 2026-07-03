/**
 * Tipos compartilhado
 */

export type EstadoProgramador =
  | "pensando"
  | "aguardando_banco"
  | "aguardando_compilador"
  | "compilando"
  | "finalizado";

/** Dados iniciais passados ao criar cada Worker */
export interface DadosIniciaisWorker {
  id: string;
  ciclos: number; // -1 = loop infinito
}

//Mensagens Worker>Coordenador 

export type MensagemWorker =
  /** Pedido de vaga no banco de dados (semáforo, 2 vagas) */
  | { tipo: "SOLICITAR_BANCO"; id: string; ciclo: number }
  /** Pedido do compilador — só válido após possuir o banco */
  | { tipo: "SOLICITAR_COMPILADOR"; id: string; ciclo: number }
  /** Libera o compilador (ordem inversa: compilador antes do banco) */
  | { tipo: "LIBERAR_COMPILADOR"; id: string; ciclo: number }
  /** Libera o banco de dados */
  | { tipo: "LIBERAR_BANCO"; id: string; ciclo: number }
  /** Atualização de estado para o painel */
  | { tipo: "ATUALIZAR_ESTADO"; id: string; estado: EstadoProgramador; ciclo: number }
  /** Worker concluiu todos os ciclos (modo finito) */
  | { tipo: "PROGRAMADOR_FINALIZADO"; id: string };

// ─── Mensagens Coordenador → Worker ─────────────────────────────────────────

export type MensagemPrincipal =
  | { tipo: "BANCO_CONCEDIDO"; id: string }
  | { tipo: "COMPILADOR_CONCEDIDO"; id: string }
  | { tipo: "ENCERRAR" };

/** Instantâneo do estado para renderizar o painel fixo */
export interface EstadoPainel {
  ciclosConfigurados: number;
  compiladorOcupante: string | null;
  bancoOcupantes: string[];
  filaBanco: string[];
  filaCompilador: string[];
  programadores: VisaoProgramador[];
  eventosRecentes: string[];
}

export interface VisaoProgramador {
  id: string;
  estado: EstadoProgramador;
  ciclo: number;
  posicaoFilaBanco?: number;
  posicaoFilaCompilador?: number;
}
