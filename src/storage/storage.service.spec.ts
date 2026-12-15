import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { StorageService } from './storage.service';

const send = jest.fn();
jest.mock('@aws-sdk/client-s3', () => {
  const actual = jest.requireActual('@aws-sdk/client-s3');
  return { ...actual, S3Client: jest.fn().mockImplementation(() => ({ send })) };
});
jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn(async (_c: any, cmd: any) => `https://signed.example/${cmd.input.Key}?sig=1`),
}));

describe('StorageService', () => {
  const env = { ...process.env };
  let svc: StorageService;

  beforeEach(() => {
    process.env.R2_ACCOUNT_ID = 'acc';
    process.env.R2_ACCESS_KEY_ID = 'id';
    process.env.R2_SECRET_ACCESS_KEY = 'secret';
    process.env.R2_BUCKET = 'mylibrary';
    process.env.R2_PUBLIC_URL = 'https://files.example.com/';
    send.mockReset().mockResolvedValue({});
    svc = new StorageService();
  });
  afterAll(() => {
    process.env = env;
  });

  it('cria URL de upload na pasta do usuário', async () => {
    const r = await svc.createUploadUrl('book-cover', 'uid123', 'image/jpeg');
    expect(r.key).toMatch(/^images\/books\/uid123\/\d+-[0-9a-f]{12}\.jpg$/);
    expect(r.publicUrl).toBe(`https://files.example.com/${r.key}`);
    expect(r.uploadUrl).toContain(r.key);
  });

  it('PDF vai para pdfs/<uid>', async () => {
    const r = await svc.createUploadUrl('book-pdf', 'uid123', 'application/pdf');
    expect(r.key).toMatch(/^pdfs\/uid123\/.+\.pdf$/);
  });

  it('recusa tipo de arquivo errado', () => {
    expect(() => svc.buildKey('profile', 'uid123', 'application/pdf')).toThrow(BadRequestException);
    expect(() => svc.buildKey('book-pdf', 'uid123', 'image/png')).toThrow(BadRequestException);
  });

  it('ignora URL do Firebase ao apagar', async () => {
    const r = await svc.deleteForUser('https://firebasestorage.googleapis.com/v0/b/x/o/a.jpg', 'uid123');
    expect(r).toEqual({ deleted: false });
    expect(send).not.toHaveBeenCalled();
  });

  it('apaga arquivo do próprio usuário', async () => {
    const r = await svc.deleteForUser('https://files.example.com/images/users/uid123/a.jpg', 'uid123');
    expect(r).toEqual({ deleted: true });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('aceita a chave do PDF (pdf_storage_path)', async () => {
    await expect(svc.deleteForUser('pdfs/uid123/a.pdf', 'uid123')).resolves.toEqual({ deleted: true });
  });

  it('não deixa apagar arquivo de outro usuário', async () => {
    await expect(
      svc.deleteForUser('https://files.example.com/images/books/outro/a.jpg', 'uid123'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.deleteForUser('pdfs/outro/a.pdf', 'uid123')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('recusa caminhos estranhos', async () => {
    await expect(svc.deleteForUser('../images/users/uid123/a.jpg', 'uid123')).resolves.toEqual({ deleted: false });
    await expect(svc.deleteForUser('outra-pasta/uid123/a.jpg', 'uid123')).resolves.toEqual({ deleted: false });
  });

  it('lista os avatares com a URL pública', () => {
    const list = svc.listAvatars();
    expect(list.length).toBeGreaterThan(0);
    expect(list[0]).toEqual({ id: 'leitora-1', url: 'https://files.example.com/avatars/leitora-1.png' });
  });

  it('não apaga avatar compartilhado', async () => {
    await expect(svc.deleteForUser('https://files.example.com/avatars/gato.png', 'uid123')).resolves.toEqual({ deleted: false });
  });
});
