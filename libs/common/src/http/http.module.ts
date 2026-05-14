import { HttpModule as NestHttpMoule } from '@nestjs/axios';
import { Module } from '@nestjs/common';

@Module({
  imports: [
    NestHttpMoule.register({
      timeout: 5000,
      maxRedirects: 5,
      global: true,
      // baseURL: 'https://api.villeto.com/extractor'
    }),
  ],
})
export class HttpMoule {}
