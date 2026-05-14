// is-corporate-email.validator.ts
import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import dns from 'dns/promises'; // Node.js built-in; used only in async variant

const FREE_EMAIL_DOMAINS = [
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'icloud.com',
  'aol.com',
  // add more or load from an external list/package
];

@ValidatorConstraint({ async: true })
export class IsCorporateEmailConstraint
  implements ValidatorConstraintInterface
{
  async validate(email: any) {
    if (typeof email !== 'string') return false;
    const parts = email.split('@');
    if (parts.length !== 2) return false;
    const domain = parts[1].toLowerCase();

    // 1) blacklist check (also blocks subdomains like "mail.gmail.com")
    const isFree = FREE_EMAIL_DOMAINS.some(
      (d) => domain === d || domain.endsWith(`.${d}`),
    );
    if (isFree) return false;

    // 2) optional MX lookup — uncomment if you want to ensure the domain has mail servers
    try {
      const mx = await dns.resolveMx(domain);
      if (!mx || mx.length === 0) return false;
    } catch (err) {
      // if DNS lookup fails, treat as invalid (or change policy to true depending on your needs)
      return false;
    }

    return true;
  }

  defaultMessage(args: ValidationArguments) {
    return 'Please supply a corporate (work) email address; personal providers are not allowed.';
  }
}

export function IsCorporateEmail(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsCorporateEmailConstraint,
    });
  };
}
