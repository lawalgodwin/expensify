import { MailerService } from '@nestjs-modules/mailer';
import { Injectable } from '@nestjs/common';
import {
  COsOnboardingCompletionEvent,
  InvitationEvent,
  OnboardingConfirmEvent,
  PasswordResetOTPEvent,
} from '@app/common/notifications/events';

@Injectable()
export class MailService {
  constructor(private readonly mailerService: MailerService) {}

  async confirmOnboardingAccount(payload: OnboardingConfirmEvent) {
    const {
      companyName,
      emailAddress: contactEmail,
      onboardingId,
      otp,
    } = payload;
    const url = `example.com/auth/confirm?onboardingId=${onboardingId}`;

    return await this.mailerService.sendMail({
      to: contactEmail,
      subject: 'Villeto | Confirm your email address',
      template: 'confirmation', // The name of the template file i.e confirmation.hbs
      context: {
        // Data to be sent to template engine
        name: companyName,
        url,
        otp,
      },
    });
  }

  async sendPasswordReset(payload: PasswordResetOTPEvent) {
    await this.mailerService.sendMail({
      to: payload.email,
      subject: 'Villeto | Reset your password',
      template: 'reset-password', // The name of the template file i.e reset-password.hbs
      context: {
        // Data to be sent to template engine
        firstName: payload.firstName,
        lastName: payload.lastName,
        verificationCode: payload.otp,
      },
    });
  }

  async sendTemporaryPasswordToCOs(payload: COsOnboardingCompletionEvent) {
    const {
      companyName,
      firstName,
      lastName,
      temporaryPassword,
      emailAddress,
    } = payload;
    await this.mailerService.sendMail({
      to: payload.emailAddress,
      subject: `Villeto | Welcome to your ${companyName} workspace`,
      template: 'temp-password',
      context: {
        // Data to be sent to template engine
        email: emailAddress,
        firstName,
        lastName,
        password: temporaryPassword,
        companyName,
        supportEmail: 'support@villeto.com',
      },
    });
  }

  async sendInvitation(payload: InvitationEvent) {
    const { companyName, firstName, lastName, otp, email, department } =
      payload;
    const name = `${firstName} ${lastName}`;
    const url = `https://www.villeto.com/invitation?email=${encodeURIComponent(email)}&company=${encodeURIComponent(companyName)}&name=${encodeURIComponent(name)}`;
    await this.mailerService.sendMail({
      to: [email],
      subject: `Villeto | You’ve been invited to join ${companyName} on Villeto`,
      template: 'invitation-otp',
      context: {
        // Data to be sent to template engine
        firstName,
        lastName,
        otp,
        companyName,
        department: department || null,
        url,
      },
    });
  }
}
