import * as path from 'path';
import * as dotenv from 'dotenv';
import mongoose from 'mongoose';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

// Carrega o .env da raiz do projeto mesmo quando executa de dist/
dotenv.config({ path: path.resolve(__dirname, '..', '.env'), override: true });

// Logs de configuração
console.log('[CFG] __dirname =', __dirname);
console.log('[CFG] .env em   =', path.resolve(__dirname, '..', '.env'));
console.log('[CFG] has MONGO_URI? =', Boolean(process.env.MONGO_URI), 'len=', process.env.MONGO_URI?.length || 0);

// Mostra host e db presentes na URI (apenas para conferência)
(() => {
  try {
    const u = new URL(process.env.MONGO_URI!);
    const dbFromUri = (u.pathname || '').replace(/^\//, '') || '(none)';
    console.log('[CFG] MONGO_URI -> host:', u.host, '| db:', dbFromUri);
  } catch {
    console.warn('[CFG] MONGO_URI inválida ou não definida');
  }
})();

// (Opcional) Log de queries do Mongoose — comente se ficar verboso
mongoose.set('debug', (coll, method, query, doc) => {
  const q = JSON.stringify(query);
  const d = doc ? ' doc=' + JSON.stringify(doc) : '';
  console.log(`[MONGOOSE] ${coll}.${method} q=${q}${d}`);
});

// Eventos de conexão do Mongoose
mongoose.connection.on('connected', () => {
  console.log('🟢 MongoDB Atlas conectado — db:', mongoose.connection.db?.databaseName);
});
mongoose.connection.on('error', (err) => {
  console.error('🔴 Erro MongoDB:', err);
});
mongoose.connection.on('disconnected', () => {
  console.log('🟡 MongoDB desconectado');
});

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: '*' });

  const port = Number(process.env.PORT) || 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`🚀 Servidor rodando em http://localhost:${port}`);
}
bootstrap();
