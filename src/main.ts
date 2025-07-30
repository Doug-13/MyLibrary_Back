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
    origin: 'http://192.168.1.2:3000', // Ou '*'
  });
  await app.listen(3000, '0.0.0.0');
}
bootstrap();
