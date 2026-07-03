/**
 * entrypoint
 */

import { Worker } from "worker_threads";
import { CoordenadorRecursos } from "./coordinator.js";
import { limparPainel, renderizarPainel } from "./dashboard.js";
import type {
  EstadoPainel,
  EstadoProgramador,
  MensagemWorker,
  VisaoProgramador,
} from "./types.js";

const PROGRAMADORES = ["P1", "P2", "P3", "P4", "P5"];
const MAXIMO_EVENTOS = 8; //log

const urlWorker = new URL("./programador.worker.js", import.meta.url);

function lerCiclos(): number {
  const argumento = process.argv[2];
  if (argumento === undefined) return 3;
  const valor = Number(argumento);
  if (Number.isNaN(valor) || valor < -1 || valor === 0) {
    console.error("Uso: npm start -- [ciclos]  (ex: 3, 5, -1 para infinito)");
    process.exit(1);
  }
  return valor;
}

async function main(): Promise<void> {
  const ciclos = lerCiclos();
  const infinito = ciclos === -1;

  const threads = new Map<string, Worker>();
  const mapaEstados = new Map<string, { estado: EstadoProgramador; ciclo: number }>();
  const eventosRecentes: string[] = [];

  for (const id of PROGRAMADORES) {
    mapaEstados.set(id, { estado: "pensando", ciclo: 0 });
  }

  let coordenador!: CoordenadorRecursos;

  function registrarEvento(mensagem: string): void {
    const hora = new Date().toLocaleTimeString("pt-BR");
    eventosRecentes.unshift(`[${hora}] ${mensagem}`);
    if (eventosRecentes.length > MAXIMO_EVENTOS) eventosRecentes.pop();
  }

  function montarEstado(): EstadoPainel {
    const instantaneo = coordenador.obterInstantaneo();

    const programadores: VisaoProgramador[] = PROGRAMADORES.map((id) => {
      const atual = mapaEstados.get(id)!;
      return {
        id,
        estado: atual.estado,
        ciclo: atual.ciclo,
        posicaoFilaBanco: coordenador.posicaoFilaBanco(id),
        posicaoFilaCompilador: coordenador.posicaoFilaCompilador(id),
      };
    });

    return {
      ciclosConfigurados: ciclos,
      compiladorOcupante: instantaneo.compiladorOcupante,
      bancoOcupantes: instantaneo.bancoOcupantes,
      filaBanco: instantaneo.filaBanco,
      filaCompilador: instantaneo.filaCompilador,
      programadores,
      eventosRecentes: [...eventosRecentes],
    };
  }

  function atualizarPainel(): void {
    renderizarPainel(montarEstado());
  }

  coordenador = new CoordenadorRecursos(
    (id) => {
      threads.get(id)?.postMessage({ tipo: "BANCO_CONCEDIDO", id });
      atualizarPainel();
    },
    (id) => {
      threads.get(id)?.postMessage({ tipo: "COMPILADOR_CONCEDIDO", id });
      atualizarPainel();
    },
    (mensagem) => {
      registrarEvento(mensagem);
      atualizarPainel();
    },
  );

  registrarEvento(
    infinito
      ? "Simulacao infinita iniciada"
      : `Simulacao iniciada (${ciclos} ciclos x 5 programadores)`,
  );
  atualizarPainel();

  let totalFinalizados = 0;
  let resolverTodosFinalizados: (() => void) | undefined;
  const todosFinalizados = infinito
    ? null
    : new Promise<void>((resolve) => {
        resolverTodosFinalizados = resolve;
      });

      /* Cria threads para cada programador */
  for (const id of PROGRAMADORES) {
    const thread = new Worker(urlWorker, {
      workerData: { id, ciclos },
    });

    threads.set(id, thread);

    thread.on("message", (mensagem: MensagemWorker) => {
      switch (mensagem.tipo) {
        case "ATUALIZAR_ESTADO":
          mapaEstados.set(mensagem.id, {
            estado: mensagem.estado,
            ciclo: mensagem.ciclo,
          });
          atualizarPainel();
          break;

        case "SOLICITAR_BANCO":
          coordenador.solicitarBanco(mensagem.id);
          atualizarPainel();
          break;

        case "SOLICITAR_COMPILADOR":
          coordenador.solicitarCompilador(mensagem.id);
          atualizarPainel();
          break;

        case "LIBERAR_COMPILADOR":
          coordenador.liberarCompilador(mensagem.id);
          atualizarPainel();
          break;

        case "LIBERAR_BANCO":
          coordenador.liberarBanco(mensagem.id);
          atualizarPainel();
          break;

        case "PROGRAMADOR_FINALIZADO":
          totalFinalizados++;
          {
            const atual = mapaEstados.get(mensagem.id);
            mapaEstados.set(mensagem.id, {
              estado: "finalizado",
              ciclo: atual?.ciclo ?? ciclos,
            });
          }
          registrarEvento(`${mensagem.id} finalizou todos os ciclos`);
          atualizarPainel();
          if (totalFinalizados >= PROGRAMADORES.length) {
            resolverTodosFinalizados?.();
          }
          break;
      }
    });

    thread.on("error", (erro) => {
      registrarEvento(`ERRO em ${id}: ${erro.message}`);
      atualizarPainel();
    });
  }

  if (!infinito && todosFinalizados) {
    await todosFinalizados;

    for (const thread of threads.values()) {
      thread.postMessage({ tipo: "ENCERRAR" });
      await thread.terminate();
    }

    registrarEvento("Simulacao finalizada sem deadlock");
    atualizarPainel();

    await aguardar(1500);
    limparPainel();
    console.log("\nSimulacao concluida com sucesso.\n");
  } else {
    process.on("SIGINT", async () => {
      limparPainel();
      console.log("\n\nSimulacao interrompida pelo usuario.\n");
      for (const thread of threads.values()) {
        thread.postMessage({ tipo: "ENCERRAR" });
        await thread.terminate();
      }
      process.exit(0);
    });

    await new Promise<void>(() => {});
  }
}

function aguardar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((erro) => {
  limparPainel();
  console.error("Erro fatal:", erro);
  process.exit(1);
});
