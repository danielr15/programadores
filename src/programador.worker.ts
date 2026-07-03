/**
 * Worker thread
 */

import { parentPort, workerData } from "worker_threads";
import type {
  DadosIniciaisWorker,
  MensagemPrincipal,
  MensagemWorker,
} from "./types.js";

if (!parentPort) {
  throw new Error("Este arquivo deve ser executado como Worker thread.");
}

const { id, ciclos } = workerData as DadosIniciaisWorker;

let resolverBanco: (() => void) | null = null;
let resolverCompilador: (() => void) | null = null;

parentPort.on("message", (mensagem: MensagemPrincipal) => {
  if (mensagem.tipo === "BANCO_CONCEDIDO" && mensagem.id === id) {
    resolverBanco?.();
    resolverBanco = null;
  }

  if (mensagem.tipo === "COMPILADOR_CONCEDIDO" && mensagem.id === id) {
    resolverCompilador?.();
    resolverCompilador = null;
  }

  if (mensagem.tipo === "ENCERRAR") {
    process.exit(0);
  }
});

function enviar(mensagem: MensagemWorker): void {
  parentPort!.postMessage(mensagem);
}

function aguardar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function aleatorioMs(minimo: number, maximo: number): number {
  return Math.floor(Math.random() * (maximo - minimo + 1)) + minimo;
}

function adquirirBanco(ciclo: number): Promise<void> {
  return new Promise((resolve) => {
    resolverBanco = resolve;
    enviar({ tipo: "SOLICITAR_BANCO", id, ciclo });
  });
}

function adquirirCompilador(ciclo: number): Promise<void> {
  return new Promise((resolve) => {
    resolverCompilador = resolve;
    enviar({ tipo: "SOLICITAR_COMPILADOR", id, ciclo });
  });
}

async function executar(): Promise<void> {
  let iteracao = 0;

  while (ciclos === -1 || iteracao < ciclos) {
    const cicloAtual = iteracao + 1;

    // 1. Pensar
    enviar({ tipo: "ATUALIZAR_ESTADO", id, estado: "pensando", ciclo: cicloAtual });
    await aguardar(aleatorioMs(300, 900));

    // 2. Adquirir banco
    enviar({
      tipo: "ATUALIZAR_ESTADO",
      id,
      estado: "aguardando_banco",
      ciclo: cicloAtual,
    });
    await adquirirBanco(cicloAtual);

    // 3. Adquirir compilador (segura o banco enquanto espera)
    enviar({
      tipo: "ATUALIZAR_ESTADO",
      id,
      estado: "aguardando_compilador",
      ciclo: cicloAtual,
    });
    await adquirirCompilador(cicloAtual);

    // 4. Compilar (possui banco + compilador)
    enviar({ tipo: "ATUALIZAR_ESTADO", id, estado: "compilando", ciclo: cicloAtual });
    await aguardar(aleatorioMs(400, 1200));

    // 5. Liberar na ordem inversa: compilador -> banco
    enviar({ tipo: "LIBERAR_COMPILADOR", id, ciclo: cicloAtual });
    enviar({ tipo: "LIBERAR_BANCO", id, ciclo: cicloAtual });

    iteracao++;
  }

  enviar({ tipo: "ATUALIZAR_ESTADO", id, estado: "finalizado", ciclo: iteracao });
  enviar({ tipo: "PROGRAMADOR_FINALIZADO", id });
}

executar().catch((erro) => {
  console.error(`[${id}] erro fatal:`, erro);
  process.exit(1);
});
