import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { AppContext } from '../../context.js';
import { requireAuth } from '../../plugins/auth.js';
import { defineRoute, registerRoutes } from '../../shared/routes.js';
import { errorResponses, idParamSchema, noContentSchema } from '../../shared/schemas.js';
import * as holidays from './holidays.js';
import { holidayInputSchema, holidaySchema, holidayUpdateSchema } from './schemas.js';

const tags = ['Feriados'];
const security = [{ bearerAuth: [] }];

function meta(request: FastifyRequest): holidays.HolidayAuditMeta {
  return { actor: requireAuth(request), ip: request.ip };
}

const listHolidaysRoute = defineRoute({
  method: 'GET',
  url: '/holidays',
  config: { public: true },
  schema: {
    tags,
    summary: 'Feriados de hoje em diante, dias em que a loja fecha',
    description: 'As datas de visita das solicitações não podem cair nestes dias.',
    response: { 200: z.array(holidaySchema) },
  },
  handle: async ({ ctx }) => holidays.listUpcomingHolidays(ctx),
});

const createHolidayRoute = defineRoute({
  method: 'POST',
  url: '/holidays',
  config: { permission: 'holidays.manage' },
  schema: {
    tags,
    summary: 'Cadastrar feriado',
    description: 'Um dia já cadastrado responde 409 (holiday-date-taken).',
    security,
    body: holidayInputSchema,
    response: { 201: holidaySchema, ...errorResponses },
  },
  handle: async ({ ctx, request, reply }) => {
    const holiday = await holidays.createHoliday(ctx, request.body, meta(request));
    return reply.code(201).header('location', `/api/v1/holidays/${holiday.id}`).send(holiday);
  },
});

const updateHolidayRoute = defineRoute({
  method: 'PATCH',
  url: '/holidays/:id',
  config: { permission: 'holidays.manage' },
  schema: {
    tags,
    summary: 'Alterar feriado',
    description: 'Envie só o que muda; name nulo apaga o nome.',
    security,
    params: idParamSchema,
    body: holidayUpdateSchema,
    response: { 200: holidaySchema, ...errorResponses },
  },
  handle: async ({ ctx, request }) =>
    holidays.updateHoliday(ctx, request.params.id, request.body, meta(request)),
});

const deleteHolidayRoute = defineRoute({
  method: 'DELETE',
  url: '/holidays/:id',
  config: { permission: 'holidays.manage' },
  schema: {
    tags,
    summary: 'Excluir feriado',
    security,
    params: idParamSchema,
    response: { 204: noContentSchema, ...errorResponses },
  },
  handle: async ({ ctx, request, reply }) => {
    await holidays.deleteHoliday(ctx, request.params.id, meta(request));
    return reply.code(204).send();
  },
});

const HOLIDAY_ROUTES = [listHolidaysRoute, createHolidayRoute, updateHolidayRoute, deleteHolidayRoute];

export function holidayRoutes(ctx: AppContext): FastifyPluginAsyncZod {
  return async (app) => registerRoutes(app, ctx, HOLIDAY_ROUTES);
}
