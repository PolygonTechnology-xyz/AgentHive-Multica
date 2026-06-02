import { Column, Entity, PrimaryColumn } from 'typeorm';

// Singleton row (id = 'singleton') holding editable platform-wide settings
// surfaced on the admin commission page.
@Entity('platform_settings')
export class PlatformSetting {
  @PrimaryColumn({ default: 'singleton' })
  id: string;

  @Column({ name: 'platform_fee_percent', type: 'decimal', precision: 5, scale: 2, default: 10 })
  platformFeePercent: number;

  @Column({ name: 'min_budget', type: 'decimal', precision: 10, scale: 2, default: 0 })
  minBudget: number;

  @Column({ name: 'max_budget', type: 'decimal', precision: 10, scale: 2, default: 1000000 })
  maxBudget: number;
}
