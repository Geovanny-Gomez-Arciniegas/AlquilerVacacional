import { NextResponse } from 'next/server';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { sql } from '@vercel/postgres';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

const MAX_DB_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB

async function saveImageToDatabase(
  filename: string,
  contentType: string,
  buffer: Buffer
): Promise<string> {
  if (buffer.length > MAX_DB_IMAGE_BYTES) {
    throw new Error('La imagen supera el tamaño máximo permitido de 4 MB.');
  }

  await sql`
    CREATE TABLE IF NOT EXISTS uploaded_images (
      id UUID PRIMARY KEY,
      filename VARCHAR(255) NOT NULL,
      content_type VARCHAR(100) NOT NULL,
      data_base64 TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;

  const imageId = crypto.randomUUID();
  const dataBase64 = buffer.toString('base64');

  await sql`
    INSERT INTO uploaded_images (id, filename, content_type, data_base64)
    VALUES (${imageId}, ${filename}, ${contentType}, ${dataBase64})
  `;

  return `/api/images/${imageId}`;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No se envió ningún archivo.' }, { status: 400 });
    }

    if (file.type && !file.type.startsWith('image/')) {
      return NextResponse.json({ error: 'El archivo debe ser una imagen válida.' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const contentType = file.type || 'image/webp';

    // Sanitizar nombre del archivo
    const timestamp = Date.now();
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filename = `${timestamp}-${cleanFileName}`;

    const r2AccountId = (process.env.R2_ACCOUNT_ID || '').trim();
    const r2AccessKeyId = (process.env.R2_ACCESS_KEY_ID || '').trim();
    const r2SecretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || '').trim();
    const r2BucketName = (process.env.R2_BUCKET_NAME || '').trim();
    const r2Endpoint =
      (process.env.R2_ENDPOINT || '').trim() ||
      (r2AccountId ? `https://${r2AccountId}.r2.cloudflarestorage.com` : '');
    const r2PublicDomain = (process.env.R2_PUBLIC_DOMAIN || '').trim();

    // 1. Si existen credenciales de Cloudflare R2 / S3, intentar subir a R2 primero
    if (r2AccessKeyId && r2SecretAccessKey && r2BucketName && r2Endpoint) {
      try {
        const s3Client = new S3Client({
          region: 'auto',
          endpoint: r2Endpoint,
          forcePathStyle: true,
          requestChecksumCalculation: 'WHEN_REQUIRED',
          responseChecksumValidation: 'WHEN_REQUIRED',
          credentials: {
            accessKeyId: r2AccessKeyId,
            secretAccessKey: r2SecretAccessKey,
          },
        });

        const key = `properties/${filename}`;

        await (
          s3Client as unknown as {
            send: (command: PutObjectCommand) => Promise<unknown>;
          }
        ).send(
          new PutObjectCommand({
            Bucket: r2BucketName,
            Key: key,
            Body: buffer,
            ContentType: contentType,
          })
        );

        const publicUrl = r2PublicDomain
          ? `${r2PublicDomain.replace(/\/$/, '')}/${key}`
          : `${r2Endpoint.replace(/\/$/, '')}/${r2BucketName}/${key}`;

        return NextResponse.json({ url: publicUrl, storage: 'r2' });
      } catch (r2Error) {
        console.warn('R2 Upload falló, usando almacenamiento alternativo:', r2Error);
      }
    }

    // 2. En Vercel / entornos serverless el sistema de archivos es solo lectura (EROFS):
    // guardar la imagen optimizada en PostgreSQL y servirla desde /api/images/[id]
    const isReadOnlyRuntime = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

    if (!isReadOnlyRuntime) {
      try {
        const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
        await mkdir(uploadsDir, { recursive: true });

        const filePath = path.join(uploadsDir, filename);
        await writeFile(filePath, buffer);

        return NextResponse.json({ url: `/uploads/${filename}`, storage: 'local' });
      } catch (fsError: any) {
        if (fsError?.code !== 'EROFS' && fsError?.code !== 'EACCES') {
          throw fsError;
        }
        console.warn('Sistema de archivos de solo lectura, guardando imagen en PostgreSQL.');
      }
    }

    const dbImageUrl = await saveImageToDatabase(filename, contentType, buffer);
    return NextResponse.json({ url: dbImageUrl, storage: 'database' });
  } catch (error: any) {
    console.error('Error al subir imagen:', error);
    return NextResponse.json(
      { error: error?.message || 'Falló la subida de la imagen.' },
      { status: 500 }
    );
  }
}
