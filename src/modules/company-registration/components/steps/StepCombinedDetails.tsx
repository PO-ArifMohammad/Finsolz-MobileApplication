import React from 'react';
import { View } from 'react-native';
import { StepClassification } from './StepClassification';
import { StepProposedNames } from './StepProposedNames';
import { StepBusinessActivity } from './StepBusinessActivity';
import { styles } from './StepCombinedDetails.styles';

export const StepCombinedDetails: React.FC = () => {
  return (
    <View style={styles.container}>
      <StepClassification />
      <StepProposedNames />
      <StepBusinessActivity />
    </View>
  );
};

export default StepCombinedDetails;
