import { StyleSheet, Platform } from 'react-native';

export const styles = StyleSheet.create({
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#263238',
    marginBottom: 6,
  },
  selectInput: {
    height: 50,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectText: {
    fontSize: 14,
    color: '#263238',
    fontFamily: Platform.select({
      ios: 'System',
      android: 'sans-serif',
    }),
    flex: 1,
    marginRight: 8,
  },
  placeholderText: {
    color: '#94A3B8',
  },
  inputError: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
  },
  optionList: {
    gap: 8,
  },
  optionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7EDF2',
    backgroundColor: '#FFFFFF',
  },
  optionChipSelected: {
    borderColor: '#FF8A00',
    backgroundColor: '#FFF8F0',
    borderWidth: 1.5,
  },
  optionChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#263238',
    flex: 1,
    marginRight: 8,
  },
  optionChipTextSelected: {
    color: '#FF8A00',
    fontWeight: '700',
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 4,
  },
  infoIcon: {
    marginTop: 1,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: '#0369A1',
    lineHeight: 16,
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 4,
    fontWeight: '500',
  },
});
