import axios from '../axios';
import type { ApiResponse } from '../../types/api';
import type { UsageFilter, UsageReport } from '../../types/adminUsage';

// 닉네임 변경권 수여
export const grantNicknameChangeTicket = async (userId: number) => {
  const response = await axios.post(`/admin/users/${userId}/nickname-change-ticket`);
  return response.data;
};

export async function getUsageReport(filter: UsageFilter, signal: AbortSignal): Promise<UsageReport> {
  const { type, ...params } = filter;
  const path = filter.type === 'visits' ? `members/${filter.userId}/visits` : type;
  const response = await axios.get<ApiResponse<UsageReport['data']>>(`/admin/usage/${path}`, {
    signal,
    params: filter.type === 'visits' ? { days: filter.days, page: filter.page } : params,
  });
  if (!response.data?.success || !response.data.data) throw new Error('관리자 이용 현황 조회 실패');
  return { type, data: response.data.data } as UsageReport;
}
