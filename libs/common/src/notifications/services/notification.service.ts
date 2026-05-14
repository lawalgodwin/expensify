import { BadRequestException, Injectable } from '@nestjs/common';
import { NotificationRepository } from '../repositories/notification.repository';
import { Observable, Subject } from 'rxjs';
import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import { Notifications } from '@app/common/entities';

@Injectable()
export class NotificationService {
  private streams = new Map<string, Subject<any>>();
  constructor(
    private readonly notificationRepository: NotificationRepository,
    @InjectEntityManager() private readonly entityManager: EntityManager,
  ) {}

  async getNotificaionsForCompany(companyId: string) {
    return this.notificationRepository.findAll({
      where: { company: { companyId } },
    });
  }

  async getNotificationsForUser(userId: string) {
    return this.notificationRepository.findAll({
      where: { rececipient: { userId } },
    });
  }

  async getUnreadNotificationsForUser(userId: string) {
    return this.notificationRepository.findAll({
      where: { rececipient: { userId }, isRead: false },
    });
  }

  async markAllAsReadForUser(userId: string) {
    const userNotifications = await this.getNotificationsForUser(userId);
    // mark all as read
    await this.notificationRepository.update(
      { rececipient: { userId } },
      { isRead: true },
    );
    return userNotifications;
  }

  async markAsReadForUser(userId: string, notificationId: string) {
    const notification = await this.notificationRepository.findOne({
      where: { notificationId },
    });
    if (!notification) throw new BadRequestException('Notification not found');
    // mark as read
    await this.notificationRepository.update(
      { notificationId },
      { isRead: true },
    );
    return notification;
  }

  async getUnreadCountForUser(userId: string) {
    return this.entityManager.count(Notifications, {
      where: { rececipient: { userId }, isRead: false },
    });
  }

  // Ensure a Subject exists for a user
  private getSubject(userId: string) {
    if (!this.streams.has(userId)) {
      this.streams.set(userId, new Subject<any>());
    }
    return this.streams.get(userId)!;
  }

  // Called by controllers to create SSE observable for the current user
  getStreamForUser(userId: string): Observable<any> {
    return this.getSubject(userId).asObservable();
  }

  // Notify a single user
  notifyUser(userId: string, payload: any) {
    const subject = this.getSubject(userId);
    subject.next(payload);
  }

  // Notify multiple users at once (reporter + manager)
  notifyUsers(userIds: string[], payload: any) {
    for (const id of userIds) this.notifyUser(id, payload);
  }

  // Optional: cleanup when user disconnects
  private removeUser(userId: string) {
    const subject = this.getSubject(userId);
    subject.complete();
    this.streams.delete(userId);
  }
}
