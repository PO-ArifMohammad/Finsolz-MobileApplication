import type { CompanyCategory, CompanySubCategory } from '../types/company.types';
import { isOpcCompanyType } from './companySchema';

export const isClassificationApplicable = (companyType?: string): boolean => {
  if (!companyType?.trim()) return true;
  const t = companyType.trim().toLowerCase();
  if (t.includes('llp') || t.includes('limited liability partnership') || t.includes('proprietorship')) {
    return false;
  }
  return true;
};

export const isNgoCompanyType = (companyType?: string): boolean => {
  if (!companyType?.trim()) return false;
  const t = companyType.trim().toLowerCase();
  return t.includes('section 8') || t.includes('ngo');
};

export const getAvailableCategoriesForType = (companyType?: string): CompanyCategory[] => {
  if (companyType && !isClassificationApplicable(companyType)) return [];
  if (isOpcCompanyType(companyType)) return ['Company limited by Shares'];
  if (isNgoCompanyType(companyType)) return ['Company limited by Guarantee', 'Company limited by Shares'];
  return ['Company limited by Shares', 'Company limited by Guarantee', 'Unlimited Company'];
};

export const getAvailableSubCategoriesForType = (companyType?: string): CompanySubCategory[] => {
  if (companyType && !isClassificationApplicable(companyType)) return [];
  if (isOpcCompanyType(companyType)) return ['Indian Non-Government Company'];
  return ['Indian Non-Government Company', 'State Government Company', 'Central Government Company'];
};
