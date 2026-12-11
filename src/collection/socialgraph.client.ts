import { Injectable } from '@nestjs/common';

export type Insights = {
  followers: number;
  reach: number;
  impressions: number;
};

@Injectable()
export class SocialGraphClient {
  private readonly baseUrl = process.env.SOCIALGRAPH_URL ?? 'http://127.0.0.1:4010';
  private readonly appId = process.env.SOCIALGRAPH_APP_ID ?? 'stark-sandbox';

  async getInsights(externalId: string, token: string, date: string): Promise<Insights> {
    const res = await fetch(`${this.baseUrl}/v1/accounts/${externalId}/insights?date=${date}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-App-Id': this.appId,
      },
    });

    if (!res.ok) {
      throw new Error(`SocialGraph respondeu ${res.status}`);
    }

    const body = await res.json();
    return body.data;
  }
}
