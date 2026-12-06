import { StyleSheet, Platform } from 'react-native';
import { BrandColors } from '@/shared/theme';

export const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 14,
  },
  heading: {
    fontSize: 20,
    fontWeight: '700',
    color: BrandColors.PRIMARY_BLUE,
    marginBottom: 4,
  },
  subheading: {
    fontSize: 13.5,
    color: BrandColors.TEXT_SECONDARY,
    marginBottom: 12,
    lineHeight: 18,
  },
  card: {
    backgroundColor: BrandColors.WHITE,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: BrandColors.BORDER,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 28,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: BrandColors.TEXT_PRIMARY,
    fontFamily: Platform.select({ ios: 'System', android: 'sans-serif-medium' }),
    flexShrink: 1,
    paddingRight: 8,
  },
  divider: {
    height: 1,
    backgroundColor: BrandColors.CARD_BORDER,
    marginVertical: 12,
  },
  subDivider: {
    height: 1,
    backgroundColor: BrandColors.CARD_BORDER,
    marginVertical: 10,
  },
  directorHeaderWrap: {
    marginTop: 6,
    marginBottom: 6,
  },
  directorSubheading: {
    fontSize: 13,
    fontWeight: '700',
    color: BrandColors.PRIMARY_BLUE,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
    gap: 12,
  },
  label: {
    fontSize: 13,
    color: BrandColors.TEXT_SECONDARY,
    fontFamily: Platform.select({ ios: 'System', android: 'sans-serif' }),
    flexShrink: 0,
    maxWidth: '45%',
  },
  value: {
    fontSize: 13,
    fontWeight: '600',
    color: BrandColors.TEXT_PRIMARY,
    fontFamily: Platform.select({ ios: 'System', android: 'sans-serif-medium' }),
    flex: 1,
    textAlign: 'right',
  },
  valueMultiline: {
    textAlign: 'right',
  },
});
