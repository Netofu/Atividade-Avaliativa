import request from 'supertest';
import app from '../../src/app';
import prisma from '../../src/config/database';
import { testServer } from '../helpers/test-server.helper';
import { categoryFixtures, categoryApiFixtures } from '../fixtures/categories.fixture';

describe('Category Routes Integration Tests', () => {
  beforeAll(async () => {
    await testServer;
  });

  afterAll(async () => {
    const server = await testServer;
    await server.stop();
  });

  beforeEach(async () => {
    const server = await testServer;
    await server.clearDatabase();
  });

  describe('POST /api/categories', () => {
    it('deve criar uma categoria com sucesso', async () => {
      const categoryData = categoryApiFixtures.createRequests.valid;

      const response = await request(app)
        .post('/api/categories')
        .send(categoryData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Categoria criada com sucesso');
      expect(response.body.data).toMatchObject({
        name: categoryData.name,
        description: categoryData.description,
        isActive: true
      });
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('createdAt');
      expect(response.body.data).toHaveProperty('updatedAt');

      // Verificar no banco de dados
      const savedCategory = await prisma.category.findUnique({
        where: { id: response.body.data.id }
      });
      expect(savedCategory).toBeTruthy();
      expect(savedCategory?.name).toBe(categoryData.name);
    });

    it('deve criar categoria sem descrição', async () => {
      const categoryData = categoryApiFixtures.createRequests.minimal;

      const response = await request(app)
        .post('/api/categories')
        .send(categoryData)
        .expect(201);

      expect(response.body.data.name).toBe(categoryData.name);
      expect(response.body.data.description).toBeNull();
    });

    it('deve retornar erro 400 quando nome é vazio', async () => {
      const response = await request(app)
        .post('/api/categories')
        .send(categoryApiFixtures.createRequests.invalid.emptyName)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('obrigatório');
    });

    it('deve retornar erro 400 quando nome é muito curto', async () => {
      const response = await request(app)
        .post('/api/categories')
        .send(categoryApiFixtures.createRequests.invalid.shortName)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('pelo menos 3 caracteres');
    });

    it('deve retornar erro 400 quando nome é muito longo', async () => {
      const response = await request(app)
        .post('/api/categories')
        .send(categoryApiFixtures.createRequests.invalid.longName)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('no máximo 100 caracteres');
    });

    it('deve retornar erro 409 quando categoria com mesmo nome já existe', async () => {
      const server = await testServer;
      await server.createTestCategory({ name: 'Categoria Duplicada' });

      const response = await request(app)
        .post('/api/categories')
        .send({ name: 'Categoria Duplicada', description: 'Teste' })
        .expect(409);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('já existe');
    });
  });

  describe('GET /api/categories', () => {
    it('deve listar categorias vazias', async () => {
      const response = await request(app)
        .get('/api/categories')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual([]);
      expect(response.body.pagination.total).toBe(0);
    });

    it('deve listar categorias com paginação', async () => {
      const server = await testServer;
      await server.createBulkTestReports(15); // Isso cria categorias também

      const response = await request(app)
        .get('/api/categories')
        .query({ page: 1, limit: 10 })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(10);
      expect(response.body.pagination).toMatchObject({
        page: 1,
        limit: 10,
        total: 15,
        totalPages: 2,
        hasNext: true,
        hasPrev: false
      });
    });

    it('deve filtrar categorias ativas', async () => {
      const server = await testServer;
      await server.createTestCategory({ name: 'Ativa 1', isActive: true });
      await server.createTestCategory({ name: 'Ativa 2', isActive: true });
      await server.createTestCategory({ name: 'Inativa 1', isActive: false });

      const response = await request(app)
        .get('/api/categories')
        .query({ isActive: 'true' })
        .expect(200);

      expect(response.body.data).toHaveLength(2);
      response.body.data.forEach((cat: any) => {
        expect(cat.isActive).toBe(true);
      });
    });

    it('deve filtrar categorias inativas', async () => {
      const server = await testServer;
      await server.createTestCategory({ name: 'Ativa', isActive: true });
      await server.createTestCategory({ name: 'Inativa', isActive: false });

      const response = await request(app)
        .get('/api/categories')
        .query({ isActive: 'false' })
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].isActive).toBe(false);
    });

    it('deve ordenar categorias por nome', async () => {
      const server = await testServer;
      await server.createTestCategory({ name: 'Categoria B' });
      await server.createTestCategory({ name: 'Categoria A' });
      await server.createTestCategory({ name: 'Categoria C' });

      const response = await request(app)
        .get('/api/categories')
        .expect(200);

      const names = response.body.data.map((c: any) => c.name);
      expect(names).toEqual(['Categoria A', 'Categoria B', 'Categoria C']);
    });

    it('deve retornar apenas campos selecionados', async () => {
      const server = await testServer;
      await server.createTestCategory();

      const response = await request(app)
        .get('/api/categories')
        .expect(200);

      const category = response.body.data[0];
      expect(category).toHaveProperty('id');
      expect(category).toHaveProperty('name');
      expect(category).toHaveProperty('description');
      expect(category).toHaveProperty('isActive');
      expect(category).toHaveProperty('createdAt');
      expect(category).toHaveProperty('updatedAt');
    });
  });

  describe('GET /api/categories/:id', () => {
    it('deve retornar categoria por ID', async () => {
      const server = await testServer;
      const category = await server.createTestCategory();

      const response = await request(app)
        .get(`/api/categories/${category.id}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toMatchObject({
        id: category.id,
        name: category.name,
        description: category.description,
        isActive: category.isActive
      });
    });

    it('deve incluir últimas denúncias da categoria', async () => {
      const server = await testServer;
      const { category, reports } = await server.createTestCategoryWithReports(3);

      const response = await request(app)
        .get(`/api/categories/${category.id}`)
        .expect(200);

      expect(response.body.data).toHaveProperty('reports');
      expect(response.body.data.reports).toHaveLength(3);
      expect(response.body.data.reports[0]).toHaveProperty('title');
    });

    it('deve retornar erro 404 para categoria inexistente', async () => {
      const response = await request(app)
        .get('/api/categories/99999')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Categoria não encontrada');
    });

    it('deve retornar erro 400 para ID inválido', async () => {
      const response = await request(app)
        .get('/api/categories/invalid-id')
        .expect(400);
    });
  });

  describe('PUT /api/categories/:id', () => {
    it('deve atualizar categoria com sucesso', async () => {
      const server = await testServer;
      const category = await server.createTestCategory();

      const updateData = {
        name: 'Nome Atualizado',
        description: 'Descrição atualizada'
      };

      const response = await request(app)
        .put(`/api/categories/${category.id}`)
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toMatchObject({
        id: category.id,
        name: updateData.name,
        description: updateData.description
      });

      // Verificar se updatedAt foi alterado
      expect(new Date(response.body.data.updatedAt).getTime())
        .toBeGreaterThan(new Date(category.updatedAt).getTime());
    });

    it('deve atualizar apenas o nome', async () => {
      const server = await testServer;
      const category = await server.createTestCategory();

      const response = await request(app)
        .put(`/api/categories/${category.id}`)
        .send({ name: 'Novo Nome' })
        .expect(200);

      expect(response.body.data.name).toBe('Novo Nome');
      expect(response.body.data.description).toBe(category.description);
    });

    it('deve atualizar apenas a descrição', async () => {
      const server = await testServer;
      const category = await server.createTestCategory();

      const response = await request(app)
        .put(`/api/categories/${category.id}`)
        .send({ description: 'Nova descrição' })
        .expect(200);

      expect(response.body.data.name).toBe(category.name);
      expect(response.body.data.description).toBe('Nova descrição');
    });

    it('deve desativar categoria', async () => {
      const server = await testServer;
      const category = await server.createTestCategory();

      const response = await request(app)
        .put(`/api/categories/${category.id}`)
        .send({ isActive: false })
        .expect(200);

      expect(response.body.data.isActive).toBe(false);
    });

    it('deve retornar erro 404 ao atualizar categoria inexistente', async () => {
      const response = await request(app)
        .put('/api/categories/99999')
        .send({ name: 'Teste' })
        .expect(404);
    });

    it('deve retornar erro 409 ao tentar usar nome já existente', async () => {
      const server = await testServer;
      const category1 = await server.createTestCategory({ name: 'Categoria 1' });
      const category2 = await server.createTestCategory({ name: 'Categoria 2' });

      const response = await request(app)
        .put(`/api/categories/${category2.id}`)
        .send({ name: 'Categoria 1' })
        .expect(409);

      expect(response.body.message).toContain('já existe');
    });
  });

  describe('DELETE /api/categories/:id', () => {
    it('deve deletar categoria sem denúncias', async () => {
      const server = await testServer;
      const category = await server.createTestCategory();

      const response = await request(app)
        .delete(`/api/categories/${category.id}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Categoria excluída com sucesso');

      // Verificar se foi removida
      const deleted = await prisma.category.findUnique({
        where: { id: category.id }
      });
      expect(deleted).toBeNull();
    });

    it('deve retornar erro 409 ao deletar categoria com denúncias', async () => {
      const server = await testServer;
      const { category } = await server.createTestReportWithHistory();

      const response = await request(app)
        .delete(`/api/categories/${category.id}`)
        .expect(409);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('denúncias associadas');
    });

    it('deve retornar erro 404 ao deletar categoria inexistente', async () => {
      const response = await request(app)
        .delete('/api/categories/99999')
        .expect(404);
    });

    it('deve retornar erro 400 para ID inválido', async () => {
      const response = await request(app)
        .delete('/api/categories/invalid-id')
        .expect(400);
    });
  });

  describe('Edge Cases', () => {
    it('deve lidar com caracteres especiais no nome', async () => {
      const response = await request(app)
        .post('/api/categories')
        .send({ name: 'Categoria @#$%', description: 'Teste' })
        .expect(201);

      expect(response.body.data.name).toBe('Categoria @#$%');
    });

    it('deve lidar com acentuação', async () => {
      const response = await request(app)
        .post('/api/categories')
        .send({ name: 'Categoria com Acentuação', description: 'Teste' })
        .expect(201);

      expect(response.body.data.name).toBe('Categoria com Acentuação');
    });

    it('deve lidar com descrição muito longa', async () => {
      const longDescription = 'a'.repeat(500);
      const response = await request(app)
        .post('/api/categories')
        .send({ name: 'Teste', description: longDescription })
        .expect(201);

      expect(response.body.data.description).toHaveLength(500);
    });
  });
});
