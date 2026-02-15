import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface UpdateFixture {
  id?: number;
  reportId?: number;
  comment: string;
  updatedBy: string;
  statusOld?: string;
  statusNew?: string;
  createdAt?: Date;
}

export const updateFixtures = {
  // Atualizações válidas para testes
  valid: [
    {
      comment: 'Equipe de manutenção foi acionada para resolver o problema',
      updatedBy: 'João Silva'
    },
    {
      comment: 'Problema identificado e em análise',
      updatedBy: 'Maria Santos'
    },
    {
      comment: 'Peças de reposição solicitadas',
      updatedBy: 'Pedro Oliveira'
    },
    {
      comment: 'Serviço concluído com sucesso',
      updatedBy: 'Ana Costa'
    }
  ],

  // Atualizações com dados inválidos
  invalid: [
    {
      comment: 'ABC', // Comentário muito curto
      updatedBy: 'João'
    },
    {
      comment: 'a'.repeat(1001), // Comentário muito longo
      updatedBy: 'João'
    },
    {
      comment: 'Comentário válido',
      updatedBy: '' // UpdatedBy vazio
    },
    {
      comment: 'Comentário válido',
      updatedBy: 'a'.repeat(101) // UpdatedBy muito longo
    }
  ],

  // Múltiplas atualizações para uma mesma denúncia
  multiple: [
    {
      comment: 'Primeira atualização: problema reportado',
      updatedBy: 'Usuário'
    },
    {
      comment: 'Segunda atualização: técnico designado',
      updatedBy: 'Supervisor'
    },
    {
      comment: 'Terceira atualização: em andamento',
      updatedBy: 'Técnico'
    },
    {
      comment: 'Quarta atualização: quase concluído',
      updatedBy: 'Técnico'
    },
    {
      comment: 'Quinta atualização: concluído',
      updatedBy: 'Supervisor'
    }
  ],

  // Atualizações com mudança de status
  statusUpdates: [
    {
      comment: 'Iniciando atendimento',
      updatedBy: 'Técnico',
      statusOld: 'ABERTA',
      statusNew: 'PROGRESSO'
    },
    {
      comment: 'Problema resolvido',
      updatedBy: 'Técnico',
      statusOld: 'PROGRESSO',
      statusNew: 'RESOLVIDA'
    },
    {
      comment: 'Denúncia encerrada',
      updatedBy: 'Admin',
      statusOld: 'RESOLVIDA',
      statusNew: 'FECHADA'
    },
    {
      comment: 'Cancelado por falta de informações',
      updatedBy: 'Admin',
      statusOld: 'ABERTA',
      statusNew: 'CANCELADA'
    }
  ],

  // Atualizações para testes de paginação
  paginationData: (() => {
    const updates = [];
    for (let i = 1; i <= 30; i++) {
      updates.push({
        comment: `Update de paginação número ${i} com texto suficientemente longo para passar na validação`,
        updatedBy: `User ${i}`
      });
    }
    return updates;
  })(),

  // Atualizações com diferentes timestamps
  timedUpdates: [
    {
      comment: 'Atualização antiga',
      updatedBy: 'User1',
      createdAt: new Date('2024-01-01T10:00:00')
    },
    {
      comment: 'Atualização recente',
      updatedBy: 'User2',
      createdAt: new Date('2024-01-15T10:00:00')
    },
    {
      comment: 'Atualização intermediária',
      updatedBy: 'User3',
      createdAt: new Date('2024-01-10T10:00:00')
    }
  ],

  // Cenários específicos para testes
  scenarios: {
    technicalUpdate: {
      comment: 'Verificação técnica realizada. Necessário substituir componente.',
      updatedBy: 'Técnico João'
    },
    supervisorUpdate: {
      comment: 'Aprovado o início dos reparos. Prioridade alta.',
      updatedBy: 'Supervisor Maria'
    },
    completionUpdate: {
      comment: 'Serviço concluído e testado. Funcionando normalmente.',
      updatedBy: 'Técnico João'
    },
    cancellationUpdate: {
      comment: 'Cancelado a pedido do solicitante.',
      updatedBy: 'Admin'
    }
  },

  // Helper functions
  async createUpdate(reportId: number, data: Partial<UpdateFixture> = {}) {
    const defaultData = {
      comment: 'Test update comment',
      updatedBy: 'Test User'
    };

    return await prisma.update.create({
      data: {
        ...defaultData,
        ...data,
        reportId
      }
    });
  },

  async createMultipleUpdates(reportId: number, count: number) {
    const updates = [];
    for (let i = 0; i < count; i++) {
      updates.push(
        await this.createUpdate(reportId, {
          comment: `Update ${i + 1}: Test comment with sufficient length`,
          updatedBy: `User ${i + 1}`
        })
      );
    }
    return updates;
  },

  async createStatusUpdateSequence(reportId: number) {
    const updates = [];
    for (const update of this.statusUpdates) {
      updates.push(
        await prisma.update.create({
          data: {
            reportId,
            comment: update.comment,
            updatedBy: update.updatedBy,
            statusOld: update.statusOld,
            statusNew: update.statusNew
          }
        })
      );
    }
    return updates;
  },

  async cleanup() {
    await prisma.update.deleteMany({
      where: {
        comment: {
          contains: 'Test'
        }
      }
    });
  }
};

// Dados específicos para testes de API
export const updateApiFixtures = {
  createRequests: {
    valid: {
      comment: 'Atualização válida com texto suficiente',
      updatedBy: 'Usuário Teste'
    },
    withStatus: {
      comment: 'Mudança de status',
      updatedBy: 'Sistema',
      statusOld: 'ABERTA',
      statusNew: 'PROGRESSO'
    },
    minimal: {
      comment: 'Mínimo válido',
      updatedBy: 'User'
    }
  },

  updateRequests: {
    valid: {
      comment: 'Comentário atualizado',
      updatedBy: 'Usuário Atualizado'
    }
  },

  expectedResponses: {
    created: {
      success: true,
      message: 'Atualização registrada com sucesso',
      data: {
        id: expect.any(Number),
        reportId: expect.any(Number),
        comment: expect.any(String),
        updatedBy: expect.any(String),
        createdAt: expect.any(String)
      }
    },
    list: {
      success: true,
      message: 'Atualizações listadas com sucesso',
      data: expect.any(Array),
      pagination: {
        page: expect.any(Number),
        limit: expect.any(Number),
        total: expect.any(Number),
        totalPages: expect.any(Number),
        hasNext: expect.any(Boolean),
        hasPrev: expect.any(Boolean)
      }
    }
  }
};
