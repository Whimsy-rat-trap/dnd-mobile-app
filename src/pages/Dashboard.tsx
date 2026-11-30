import React from 'react';
import { useCharacters } from '../context/CharacterContext';
import CharacterSelectionView from '../components/dashboard/CharacterSelectionView';
import CharacterDashboardView from '../components/dashboard/CharacterDashboardView';
import './Dashboard.css';

const Dashboard: React.FC = () => {
    const { currentCharacterId, getCharacter } = useCharacters();
    const character = currentCharacterId ? getCharacter(currentCharacterId) : undefined;

    if (!character) {
        return <CharacterSelectionView />;
    }

    return <CharacterDashboardView character={character} />;
};

export default Dashboard;
