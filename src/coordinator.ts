
// Coordenador de recursos 

export interface InstantaneoCoordenador {
  compiladorOcupante: string | null;
  bancoOcupantes: string[];
  filaBanco: string[];
  filaCompilador: string[];
  vagasBancoLivres: number;
  vagasCompiladorLivres: number;
}

export class CoordenadorRecursos {
  private vagasBanco = 2; //hardcoded
  private vagasCompilador = 1; //hardcoded

  private readonly filaBanco: string[] = [];
  private readonly filaCompilador: string[] = [];

  private readonly ocupantesBanco = new Set<string>();
  private ocupanteCompilador: string | null = null;

  constructor(
    private readonly aoConcederBanco: (id: string) => void,
    private readonly aoConcederCompilador: (id: string) => void,
    private readonly aoRegistrarEvento: (mensagem: string) => void,
  ) {}

  /* Pedido de vaga no banco */
  solicitarBanco(id: string): void {
    if (this.ocupantesBanco.has(id)) return; // ja tem

    if (this.vagasBanco > 0) {
      this.vagasBanco--;
      this.ocupantesBanco.add(id);
      this.aoRegistrarEvento(`${id} obteve banco de dados`);
      this.aoConcederBanco(id);
      return;
    }

    if (!this.filaBanco.includes(id)) {
      this.filaBanco.push(id);
      this.aoRegistrarEvento(`${id} aguardando vaga no banco`);
    }
  }

  /**
   * Pedido do compilador .
   * Só processado se o programador já tem o banco.
   */
  solicitarCompilador(id: string): void {
    if (!this.ocupantesBanco.has(id)) return;
    if (this.ocupanteCompilador === id) return;

    if (this.vagasCompilador > 0) {
      this.vagasCompilador--;
      this.ocupanteCompilador = id;
      this.aoRegistrarEvento(`${id} obteve compilador — pode compilar`);
      this.aoConcederCompilador(id);
      return;
    }

    if (!this.filaCompilador.includes(id)) {
      this.filaCompilador.push(id);
      this.aoRegistrarEvento(`${id} tem banco, aguardando compilador`);
    }
  }

  /** Libera compilador e tenta chama o próximo da fila */
  liberarCompilador(id: string): void {
    if (this.ocupanteCompilador !== id) return;

    this.ocupanteCompilador = null;
    this.vagasCompilador++;
    this.aoRegistrarEvento(`${id} liberou compilador`);
    this.tentarConcederCompilador();
  }

  /** Libera banco e tenta atender o próximo da fila do banco */
  liberarBanco(id: string): void {
    if (!this.ocupantesBanco.has(id)) return;

    this.ocupantesBanco.delete(id);
    this.vagasBanco++;
    this.aoRegistrarEvento(`${id} liberou banco de dados`);
    this.tentarConcederBanco();
  }

  /** Concede banco ao próximo da fila FIFO que aguarda */
  private tentarConcederBanco(): void {
    while (this.filaBanco.length > 0 && this.vagasBanco > 0) {
      const proximo = this.filaBanco.shift()!;
      this.vagasBanco--;
      this.ocupantesBanco.add(proximo);
      this.aoRegistrarEvento(`${proximo} obteve banco de dados (saiu da fila)`);
      this.aoConcederBanco(proximo);
    }
  }

  /**
   * Concede compilador ao próximo da fila FIFO q tem banco
   */
  private tentarConcederCompilador(): void {
    while (this.filaCompilador.length > 0 && this.vagasCompilador > 0) {
      const proximo = this.filaCompilador.shift()!;
      if (!this.ocupantesBanco.has(proximo)) continue;

      this.vagasCompilador--;
      this.ocupanteCompilador = proximo;
      this.aoRegistrarEvento(`${proximo} obteve compilador (saiu da fila)`);
      this.aoConcederCompilador(proximo);
      break;
    }
  }

  posicaoFilaBanco(id: string): number | undefined {
    const indice = this.filaBanco.indexOf(id);
    return indice >= 0 ? indice + 1 : undefined;
  }

  posicaoFilaCompilador(id: string): number | undefined {
    const indice = this.filaCompilador.indexOf(id);
    return indice >= 0 ? indice + 1 : undefined;
  }

  possuiBanco(id: string): boolean {
    return this.ocupantesBanco.has(id);
  }

  obterInstantaneo(): InstantaneoCoordenador {
    return {
      compiladorOcupante: this.ocupanteCompilador,
      bancoOcupantes: [...this.ocupantesBanco],
      filaBanco: [...this.filaBanco],
      filaCompilador: [...this.filaCompilador],
      vagasBancoLivres: this.vagasBanco,
      vagasCompiladorLivres: this.vagasCompilador,
    };
  }
}
