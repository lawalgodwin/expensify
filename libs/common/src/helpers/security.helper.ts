import * as bcrypt from 'bcrypt';
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'crypto';
import { promisify } from 'util';

const iv = randomBytes(16);
const algorithm = 'aes-256-ctr';
const secretKey =
  process.env.ENCRYPTION_KEY || '32_characters_long_passphrase!';

const generateKey = async (secret: string): Promise<Buffer> => {
  return promisify(scrypt)(secret, 'salt', 32) as Promise<Buffer>;
};

export const encrypt = async (plainText: string): Promise<string> => {
  const key = await generateKey(secretKey);
  const cipher = createCipheriv(algorithm, key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText), cipher.final()]);
  return `${iv.toString('hex')}:${encrypted.toString('hex')}`;
};

export const decrypt = async (cipherText: string): Promise<string> => {
  const [ivHex, encryptedText] = cipherText.split(':');
  const ivBuffer = Buffer.from(ivHex, 'hex');
  const key = await generateKey(secretKey);
  const decipher = createDecipheriv(algorithm, key, ivBuffer);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedText, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString();
};

export const hash = async (secretInPlainText: string): Promise<string> => {
  const salt = await bcrypt.genSalt();
  return bcrypt.hash(secretInPlainText, salt);
};

export const isMatch = async (
  plainTextPassword: string,
  hashedPassword: string,
): Promise<boolean> => {
  return bcrypt.compare(plainTextPassword, hashedPassword);
};

export const generateRandomToken = (length: number) =>
  randomBytes(length / 2).toString('hex');

// A function that generates a random strong password of given length (default 8)
// Ensures at least one lowercase, one uppercase, one digit and one special character
export const generateRandomPassword = (length = 8): string => {
  // Ensure minimum length to fit required character classes
  const minLength = 4;
  if (length < minLength) length = minLength;

  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const digits = '0123456789';
  const specials = '!@#$%^&*()_+~`|}{[]:;?><,./-=';
  const allCharacters = lower + upper + digits + specials;

  // Random pool to minimize crypto calls and improve performance.
  // Reads 4 bytes at a time as a uint32 and uses rejection sampling to avoid modulo bias.
  const bytesPerInt = 4;
  const poolRefillSize = 4096; // bytes
  let randomBuffer = randomBytes(poolRefillSize);
  let bufferOffset = 0;
  const uint32Range = 2 ** 32;

  const getRandomInt = (max: number): number => {
    if (max <= 0) return 0;
    const limit = Math.floor(uint32Range / max) * max; // for rejection sampling
    while (true) {
      if (bufferOffset + bytesPerInt > randomBuffer.length) {
        randomBuffer = randomBytes(poolRefillSize);
        bufferOffset = 0;
      }
      const randUint32 = randomBuffer.readUInt32BE(bufferOffset);
      bufferOffset += bytesPerInt;
      if (randUint32 < limit) {
        return randUint32 % max;
      }
      // otherwise reject and draw again (very rare)
    }
  };

  const passwordChars: string[] = [];
  // Guarantee at least one of each required category
  passwordChars.push(lower[getRandomInt(lower.length)]);
  passwordChars.push(upper[getRandomInt(upper.length)]);
  passwordChars.push(digits[getRandomInt(digits.length)]);
  passwordChars.push(specials[getRandomInt(specials.length)]);

  // Fill the rest with random characters from the full set
  for (let position = passwordChars.length; position < length; position++) {
    passwordChars.push(allCharacters[getRandomInt(allCharacters.length)]);
  }

  // Shuffle using Fisher-Yates with crypto-backed randomness
  for (
    let currentIndex = passwordChars.length - 1;
    currentIndex > 0;
    currentIndex--
  ) {
    const swapIndex = getRandomInt(currentIndex + 1);
    const temp = passwordChars[currentIndex];
    passwordChars[currentIndex] = passwordChars[swapIndex];
    passwordChars[swapIndex] = temp;
  }

  return passwordChars.join('');
};

export const generateOTP = (length = 6): string => {
  const digits = '0123456789';
  let otp = '';
  for (let i = 0; i < length; i++) {
    otp += digits[Math.floor(Math.random() * digits.length)];
  }
  return otp;
};
