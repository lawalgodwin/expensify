import { Controller, Get } from '@nestjs/common';
import { WorkerService } from './worker.service';
import { OnEmailNotificationEvent } from '@app/common/notifications/decorators/event.decorator';
import {
  COsOnboardingCompletionEvent,
  InvitationEvent,
  NotificationEvent,
  OnboardingConfirmEvent,
  PasswordResetOTPEvent,
} from '@app/common/notifications/events';
import { MailService } from './notifications/services/mail.service';

@Controller()
export class WorkerController {
  constructor(
    private readonly workerService: WorkerService,
    private readonly mailService: MailService,
  ) {}

  @Get()
  getHello(): string {
    return this.workerService.getHello();
  }

  @OnEmailNotificationEvent(NotificationEvent.CONFIRM_ONBOARDING)
  async handleOnboardingAccountConfirmation(payload: OnboardingConfirmEvent) {
    // console.log(payload);
    this.mailService.confirmOnboardingAccount(payload);
  }

  @OnEmailNotificationEvent(NotificationEvent.CONTROLLING_OFFICER_ONBOARDED)
  async handleControllingOfficersOnboardingNotification(
    payload: COsOnboardingCompletionEvent,
  ) {
    this.mailService.sendTemporaryPasswordToCOs(payload);
  }

  @OnEmailNotificationEvent(NotificationEvent.SEND_INVITATION_TO_USER)
  async handleUserCreationAndInvitationNotification(payload: InvitationEvent) {
    this.mailService.sendInvitation(payload);
  }

  @OnEmailNotificationEvent(NotificationEvent.SEND_PASSWORD_RESET_OTP)
  async handlePasswordResetLinkNotification(payload: PasswordResetOTPEvent) {
    this.mailService.sendPasswordReset(payload);
  }
}
