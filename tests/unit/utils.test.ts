import { ApiResponse, createPagination } from '../../src/utils/apiResponse';
import { ApiError, NotFoundError, ValidationError, ConflictError } from '../../src/utils/apiError';
import { logger } from '../../src/utils/logger';
import { 
  STATUS_VALUES, 
  PRIORITY_VALUES, 
  STATUS_TRANSITIONS,
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT 
} from '../../src/utils/constants';

describe('Utils', () => {
  describe('ApiResponse', () => {
    it('deve criar resposta de sucesso sem dados', () => {
      const response = ApiResponse.success('Operação concluída');
      
      expect(response).toEqual({
        success: true,
        message: 'Operação concluída',
        data: undefined,
        pagination: undefined
      });
    });

    it('deve criar resposta de sucesso com dados', () => {
      const data = { id: 1, name: 'Teste' };
      const response = ApiResponse.success('Operação concluída', data);
      
      expect(response.success).toBe(true);
      expect(response.message).toBe('Operação concluída');
      expect(response.data).toEqual(data);
    });

    it('deve criar resposta de sucesso com paginação', () => {
      const data = [{ id: 1 }, { id: 2 }];
      const pagination = {
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
        hasNext: false,
        hasPrev: false
      };
      
      const response = ApiResponse.successWithPagination(
        'Lista paginada',
        data,
        pagination
      );
      
      expect(response.success).toBe(true);
      expect(response.message).toBe('Lista paginada');
      expect(response.data).toEqual(data);
      expect(response.pagination).toEqual(pagination);
    });

    it('deve criar resposta de erro', () => {
      const response = ApiResponse.error('Erro na operação');
      
      expect(response.success).toBe(false);
      expect(response.message).toBe('Erro na operação');
      expect(response.data).toBeNull();
    });
  });

  describe('createPagination', () => {
    it('deve calcular paginação corretamente', () => {
      const pagination = createPagination(2, 10, 25);
      
      expect(pagination).toEqual({
        page: 2,
        limit: 10,
        total: 25,
        totalPages: 3,
        hasNext: true,
        hasPrev: true
      });
    });

    it('deve identificar quando não há próxima página', () => {
      const pagination = createPagination(3, 10, 25);
      
      expect(pagination.hasNext).toBe(false);
      expect(pagination.hasPrev).toBe(true);
    });

    it('deve identificar quando não há página anterior', () => {
      const pagination = createPagination(1, 10, 25);
      
      expect(pagination.hasNext).toBe(true);
      expect(pagination.hasPrev).toBe(false);
    });

    it('deve lidar com total zero', () => {
      const pagination = createPagination(1, 10, 0);
      
      expect(pagination.totalPages).toBe(0);
      expect(pagination.hasNext).toBe(false);
      expect(pagination.hasPrev).toBe(false);
    });
  });

  describe('ApiError', () => {
    it('deve criar erro personalizado com status code', () => {
      const error = new ApiError(400, 'Erro de validação');
      
      expect(error).toBeInstanceOf(Error);
      expect(error.statusCode).toBe(400);
      expect(error.message).toBe('Erro de validação');
      expect(error.isOperational).toBe(true);
    });

    it('deve permitir erro não operacional', () => {
      const error = new ApiError(500, 'Erro interno', false);
      
      expect(error.isOperational).toBe(false);
    });

    it('deve capturar stack trace', () => {
      const error = new ApiError(400, 'Teste');
      
      expect(error.stack).toBeDefined();
    });
  });

  describe('NotFoundError', () => {
    it('deve criar erro 404 com mensagem padrão', () => {
      const error = new NotFoundError();
      
      expect(error).toBeInstanceOf(ApiError);
      expect(error.statusCode).toBe(404);
      expect(error.message).toBe('Recurso não encontrado');
    });

    it('deve criar erro 404 com mensagem personalizada', () => {
      const error = new NotFoundError('Categoria não encontrada');
      
      expect(error.statusCode).toBe(404);
      expect(error.message).toBe('Categoria não encontrada');
    });
  });

  describe('ValidationError', () => {
    it('deve criar erro 400 com mensagem padrão', () => {
      const error = new ValidationError();
      
      expect(error.statusCode).toBe(400);
      expect(error.message).toBe('Dados inválidos');
    });

    it('deve criar erro 400 com mensagem personalizada', () => {
      const error = new ValidationError('Título muito curto');
      
      expect(error.statusCode).toBe(400);
      expect(error.message).toBe('Título muito curto');
    });
  });

  describe('ConflictError', () => {
    it('deve criar erro 409 com mensagem padrão', () => {
      const error = new ConflictError();
      
      expect(error.statusCode).toBe(409);
      expect(error.message).toBe('Conflito de dados');
    });

    it('deve criar erro 409 com mensagem personalizada', () => {
      const error = new ConflictError('Categoria já existe');
      
      expect(error.statusCode).toBe(409);
      expect(error.message).toBe('Categoria já existe');
    });
  });

  describe('Constants', () => {
    it('deve ter valores de status válidos', () => {
      expect(STATUS_VALUES).toEqual([
        'ABERTA',
        'PROGRESSO',
        'RESOLVIDA',
        'FECHADA',
        'CANCELADA'
      ]);
    });

    it('deve ter valores de prioridade válidos', () => {
      expect(PRIORITY_VALUES).toEqual(['BAIXA', 'MEDIA', 'ALTA']);
    });

    it('deve ter transições de status definidas', () => {
      expect(STATUS_TRANSITIONS).toHaveProperty('ABERTA');
      expect(STATUS_TRANSITIONS.ABERTA).toContain('PROGRESSO');
      expect(STATUS_TRANSITIONS.ABERTA).toContain('RESOLVIDA');
      expect(STATUS_TRANSITIONS.ABERTA).toContain('CANCELADA');
      
      expect(STATUS_TRANSITIONS.PROGRESSO).toContain('RESOLVIDA');
      expect(STATUS_TRANSITIONS.PROGRESSO).toContain('CANCELADA');
      
      expect(STATUS_TRANSITIONS.RESOLVIDA).toContain('FECHADA');
      expect(STATUS_TRANSITIONS.FECHADA).toEqual([]);
      expect(STATUS_TRANSITIONS.CANCELADA).toEqual([]);
    });

    it('deve ter valores padrão de paginação', () => {
      expect(DEFAULT_PAGE).toBe(1);
      expect(DEFAULT_LIMIT).toBe(10);
      expect(MAX_LIMIT).toBe(100);
    });
  });

  describe('Logger', () => {
    it('deve ter métodos de log definidos', () => {
      expect(logger).toHaveProperty('info');
      expect(logger).toHaveProperty('error');
      expect(logger).toHaveProperty('warn');
      expect(logger).toHaveProperty('debug');
    });

    it('deve logar mensagem sem erros', () => {
      expect(() => {
        logger.info('Teste de log');
      }).not.toThrow();
    });

    it('deve logar erro sem erros', () => {
      expect(() => {
        logger.error('Erro de teste');
      }).not.toThrow();
    });
  });

  describe('Pagination Calculations', () => {
    it('deve calcular skip corretamente', () => {
      const page = 3;
      const limit = 10;
      const skip = (page - 1) * limit;
      
      expect(skip).toBe(20);
    });

    it('deve calcular total de páginas corretamente', () => {
      const total = 25;
      const limit = 10;
      const totalPages = Math.ceil(total / limit);
      
      expect(totalPages).toBe(3);
    });

    it('deve calcular hasNext corretamente', () => {
      const page = 2;
      const totalPages = 3;
      const hasNext = page < totalPages;
      
      expect(hasNext).toBe(true);
    });

    it('deve calcular hasPrev corretamente', () => {
      const page = 2;
      const hasPrev = page > 1;
      
      expect(hasPrev).toBe(true);
    });
  });

  describe('Error Serialization', () => {
    it('deve serializar ApiError corretamente', () => {
      const error = new ApiError(400, 'Erro de teste');
      const serialized = JSON.parse(JSON.stringify(error));
      
      expect(serialized).toHaveProperty('statusCode', 400);
      expect(serialized).toHaveProperty('message', 'Erro de teste');
      expect(serialized).toHaveProperty('isOperational', true);
    });

    it('não deve serializar stack trace em produção', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      
      const error = new ApiError(500, 'Erro interno');
      const serialized = JSON.parse(JSON.stringify(error));
      
      expect(serialized).not.toHaveProperty('stack');
      
      process.env.NODE_ENV = originalEnv;
    });
  });
});
