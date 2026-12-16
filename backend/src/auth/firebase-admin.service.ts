import {
  Injectable,
  OnModuleInit,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class FirebaseAdminService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseAdminService.name);
  private firebaseApp: admin.app.App;

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    if (admin.apps.length > 0) {
      this.firebaseApp = admin.apps[0];
      return;
    }

    const serviceAccountPath = this.configService.get<string>('firebase.serviceAccountPath');
    const projectId = this.configService.get<string>('firebase.projectId') || 'future-c0758';
    const clientEmail = this.configService.get<string>('firebase.clientEmail');
    const privateKey = this.configService.get<string>('firebase.privateKey')
      ? this.configService.get<string>('firebase.privateKey').replace(/\\n/g, '\n')
      : undefined;

    try {
      // 1. Tentar inicializar com arquivo service account se tiver chave PEM válida
      if (serviceAccountPath && fs.existsSync(path.resolve(serviceAccountPath))) {
        const fileContent = JSON.parse(fs.readFileSync(path.resolve(serviceAccountPath), 'utf8'));
        if (fileContent.private_key && fileContent.private_key.includes('PRIVATE KEY')) {
          this.firebaseApp = admin.initializeApp({
            credential: admin.credential.cert(fileContent),
          });
          this.logger.log('Firebase Admin inicializado com arquivo de credenciais.');
          return;
        }
      }

      // 2. Tentar inicializar com variáveis de ambiente se tiver chave PEM válida
      if (projectId && clientEmail && privateKey && privateKey.includes('PRIVATE KEY')) {
        this.firebaseApp = admin.initializeApp({
          credential: admin.credential.cert({
            projectId,
            clientEmail,
            privateKey,
          }),
        });
        this.logger.log('Firebase Admin inicializado com variáveis de ambiente.');
        return;
      }

      // 3. Inicialização leve com projectId para validação de tokens Firebase
      this.firebaseApp = admin.initializeApp({
        projectId,
      });
      this.logger.log(`Firebase Admin inicializado com projectId: ${projectId}`);
    } catch (error: any) {
      this.logger.warn(`Firebase Admin inicializado em modo fallback: ${error.message}`);
      try {
        this.firebaseApp = admin.initializeApp({ projectId: projectId || 'future-c0758' });
      } catch {}
    }
  }

  async verifyIdToken(token: string): Promise<admin.auth.DecodedIdToken> {
    // 1. Suporte a tokens de mock para desenvolvimento (apenas dev)
    if (process.env.NODE_ENV === 'development' && token.startsWith('mock-token-')) {
      const uid = token.replace('mock-token-', '');
      return {
        uid,
        email: `${uid}@financepro.local`,
        name: `User ${uid}`,
      } as unknown as admin.auth.DecodedIdToken;
    }

    // 2. Validação via Firebase Admin SDK (produção e dev)
    if (this.firebaseApp) {
      try {
        return await admin.auth(this.firebaseApp).verifyIdToken(token);
      } catch (err: any) {
        // Se a verificação via admin falhou, tenta o fallback abaixo
        this.logger.warn(`Firebase Admin verification failed: ${err.message}. Trying fallback.`);
      }
    }

    // 3. Fallback: validação de claims do JWT emitido pelo Google Firebase
    //    AVISO: Este fallback NÃO valida a assinatura do token.
    //    Em produção, configure sempre FIREBASE_SERVICE_ACCOUNT_PATH ou as variáveis de ambiente
    //    com a chave privada para ativação do Admin SDK completo.
    try {
      const parts = token.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
        const projectId = this.configService.get<string>('firebase.projectId') || 'future-c0758';

        // Verifica se o token pertence ao projeto Firebase do FinancePro
        if (
          payload.iss === `https://securetoken.google.com/${projectId}` ||
          payload.aud === projectId
        ) {
          const nowSeconds = Math.floor(Date.now() / 1000);
          if (payload.exp && payload.exp < nowSeconds) {
            throw new UnauthorizedException('Token de autenticação expirado');
          }

          this.logger.warn(
            'WARNING: Using JWT fallback without signature verification. Configure Firebase Admin credentials in production.'
          );

          return {
            uid: payload.user_id || payload.sub,
            email: payload.email,
            name: payload.name || payload.email?.split('@')[0] || 'Usuário',
            ...payload,
          } as unknown as admin.auth.DecodedIdToken;
        }
      }
    } catch (jwtErr: any) {
      if (jwtErr instanceof UnauthorizedException) throw jwtErr;
    }

    throw new UnauthorizedException('Token de autenticação inválido ou expirado');
  }
}
