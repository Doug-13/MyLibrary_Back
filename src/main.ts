// import { NestFactory } from '@nestjs/core';
// import { AppModule } from './app.module';

// async function bootstrap() {
//   const app = await NestFactory.create(AppModule);
//   app.enableCors();

//   await app.listen(3000, '0.0.0.0');  // <== IMPORTANTE para aceitar conexões externas na rede local
//   console.log('Servidor rodando na porta 3000');
// }
// bootstrap();
import * as dotenv from 'dotenv';
dotenv.config();

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: '*', // ou especifique URLs se preferir
  });

  const port = process.env.PORT || 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`Servidor rodando na porta ${port}`);
}
bootstrap();
