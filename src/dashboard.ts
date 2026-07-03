/**
 * Painel fixo em tempo real usando log-update.
 * Estados representados apenas por cores — sem emojis.
 */

import logUpdate from "log-update";
import pc from "picocolors";
import type { EstadoPainel, EstadoProgramador } from "./types.js";

const CORES: Record<string, (texto: string) => string> = {
  P1: pc.cyan,
  P2: pc.green,
  P3: pc.yellow,
  P4: pc.magenta,
  P5: pc.blue,
};

/** Cor e estilo de cada estado */
const ESTILO_ESTADO: Record<EstadoProgramador, (texto: string) => string> = {
  pensando: pc.dim,
  aguardando_banco: pc.yellow,
  aguardando_compilador: pc.cyan,
  compilando: (texto) => pc.bold(pc.green(texto)),
  finalizado: pc.dim,
};

const TEXTO_ESTADO: Record<EstadoProgramador, string> = {
  pensando: "PENSANDO",
  aguardando_banco: "ESP. BANCO",
  aguardando_compilador: "ESP. COMP.",
  compilando: "COMPILANDO",
  finalizado: "FINALIZADO",
};

function corProgramador(id: string): (texto: string) => string {
  return CORES[id] ?? pc.white;
}

function truncar(texto: string, maximo: number): string {
  const semCor = texto.replace(/\x1b\[[0-9;]*m/g, "");
  if (semCor.length <= maximo) return texto;
  return texto.slice(0, maximo - 1) + "...";
}

function caixa(titulo: string, linhas: string[], largura = 52): string {
  const interno = largura - 2;
  const topo = `┌─ ${titulo} ${"─".repeat(Math.max(0, interno - titulo.length - 3))}┐`;
  const corpo = linhas.map((linha) => {
    const visivel = linha.replace(/\x1b\[[0-9;]*m/g, "");
    const espaco = Math.max(0, interno - visivel.length);
    return `│ ${linha}${" ".repeat(espaco)}│`;
  });
  const base = `└${"─".repeat(interno)}┘`;
  return [topo, ...corpo, base].join("\n");
}

function formatarCiclo(ciclo: number, total: number): string {
  if (total === -1) return `ciclo ${ciclo} (inf)`;
  return `ciclo ${ciclo}/${total}`;
}

function formatarEmUso(ids: string[]): string {
  if (ids.length === 0) return pc.dim("livre");
  return ids.map((id) => corProgramador(id)(id)).join(", ");
}

function formatarEmUsoUnico(id: string | null): string {
  if (id === null) return pc.dim("livre");
  return corProgramador(id)(id);
}

function formatarFila(fila: string[]): string {
  if (fila.length === 0) return pc.dim("(vazia)");
  return fila.map((id) => corProgramador(id)(id)).join(" -> ");
}

function renderizarRecursos(estado: EstadoPainel): string[] {
  return [
    `Banco (2):`,
    `  em uso: ${formatarEmUso(estado.bancoOcupantes)}`,
    `  fila:   ${formatarFila(estado.filaBanco)}`,
    `Compilador (1):`,
    `  em uso: ${formatarEmUsoUnico(estado.compiladorOcupante)}`,
    `  fila:   ${formatarFila(estado.filaCompilador)}`,
  ];
}

function renderizarProgramadores(estado: EstadoPainel): string[] {
  return estado.programadores.map((programador) => {
    const rotulo = ESTILO_ESTADO[programador.estado](
      TEXTO_ESTADO[programador.estado].padEnd(12),
    );
    const id = corProgramador(programador.id)(programador.id.padEnd(3));
    const ciclo = pc.dim(formatarCiclo(programador.ciclo, estado.ciclosConfigurados));

    const infoFila = [
      programador.posicaoFilaBanco !== undefined
        ? pc.yellow(`banco #${programador.posicaoFilaBanco}`)
        : "",
      programador.posicaoFilaCompilador !== undefined
        ? pc.cyan(`comp #${programador.posicaoFilaCompilador}`)
        : "",
    ]
      .filter(Boolean)
      .join("  ");

    const fila = infoFila ? `  ${infoFila}` : "";

    return `${id} ${rotulo} ${ciclo}${fila}`;
  });
}

function renderizarEventos(estado: EstadoPainel): string[] {
  if (estado.eventosRecentes.length === 0) {
    return [pc.dim("(aguardando eventos...)")];
  }
  return estado.eventosRecentes.map((evento) => pc.dim(`- ${truncar(evento, 48)}`));
}

/** Redesenha o painel inteiro no terminal */
export function renderizarPainel(estado: EstadoPainel): void {
  const modo =
    estado.ciclosConfigurados === -1
      ? pc.red("INFINITO") + pc.dim(" -- Ctrl+C para parar")
      : pc.white(`${estado.ciclosConfigurados} ciclos`);

  const cabecalho = pc.bold(`  Laboratorio de Programadores  [${modo}]`);

  const painel = [
    cabecalho,
    "",
    caixa("Recursos", renderizarRecursos(estado), 54),
    "",
    caixa("Programadores", renderizarProgramadores(estado)),
    "",
    caixa("Eventos recentes", renderizarEventos(estado), 54),
  ].join("\n");

  logUpdate(painel);
}

/** Limpa o painel fixo e permite log normal no console */
export function limparPainel(): void {
  logUpdate.clear();
  logUpdate.done();
}
