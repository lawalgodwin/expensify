export enum NotificationEvent {
  CONFIRM_ONBOARDING = 'confirm.onboarding',
  CONTROLLING_OFFICER_ONBOARDED = 'CONTROLLING_OFFICER_ONBOARDED',
  SEND_INVITATION_TO_USER = 'send.invitation.to.user',
  SEND_PASSWORD_RESET_OTP = 'send.password.reset.otp',
}

export class OnboardingConfirmEvent {
  constructor(
    public readonly emailAddress: string,
    public readonly companyName: string,
    public readonly onboardingId: string,
    public readonly otp: string,
  ) {}
}

export class COsOnboardingCompletionEvent {
  constructor(
    public readonly emailAddress: string,
    public readonly firstName: string,
    public readonly lastName: string,
    public readonly companyName: string,
    public readonly temporaryPassword: string,
  ) {}
}

export class InvitationEvent {
  constructor(
    public readonly email: string,
    public readonly firstName: string,
    public readonly lastName: string,
    public readonly companyName: string,
    public readonly department: string,
    public readonly otp: string,
  ) {}
}

export class PasswordResetOTPEvent {
  constructor(
    public readonly email: string,
    public readonly firstName: string,
    public readonly lastName: string,
    public readonly companyName: string,
    public readonly otp: string,
  ) {}
}
