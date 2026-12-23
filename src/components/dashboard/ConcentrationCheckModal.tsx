import React from 'react';
import Modal from '../Modal';
import { Character } from '../../types/Character';
import { useToast } from '../../context/ToastContext';

interface Props {
    character: Character;
    concentrationCheck: { spellId: string; dc: number; conMod: number };
    onResolve: (success: boolean) => void;
}

const ConcentrationCheckModal: React.FC<Props> = ({ character, concentrationCheck, onResolve }) => {
    const toast = useToast();

    const roll = () => {
        const d20 = Math.floor(Math.random() * 20) + 1;
        const total = d20 + concentrationCheck.conMod;
        const success = total >= concentrationCheck.dc;
        const spellName =
            character.spells.find((s) => s.id === concentrationCheck.spellId)?.name || 'unknown';

        toast.success(
            `You rolled ${d20} + ${concentrationCheck.conMod} = ${total}. ${
                success ? 'Concentration maintained!' : `Concentration on "${spellName}" is lost.`
            }`
        );
        onResolve(success);
    };

    return (
        <Modal isOpen={true} onClose={() => {}}>
            <div className="db-concentration-modal">
                <h3 className="db-concentration-modal-title">Concentration Check</h3>
                <p className="db-concentration-modal-text">
                    You are concentrating on a spell and took damage. You must make a Constitution
                    saving throw.
                </p>
                <div className="db-concentration-details">
                    <div className="db-concentration-detail">
                        <span className="db-concentration-detail-label">DC:</span>
                        <span className="db-concentration-detail-value">
                            {concentrationCheck.dc}
                        </span>
                    </div>
                    <div className="db-concentration-detail">
                        <span className="db-concentration-detail-label">
                            Your Constitution modifier:
                        </span>
                        <span className="db-concentration-detail-value">
                            {concentrationCheck.conMod >= 0 ? '+' : ''}
                            {concentrationCheck.conMod}
                        </span>
                    </div>
                </div>
                <div className="db-concentration-actions">
                    <button className="db-concentration-roll-btn" onClick={roll}>
                        Roll Constitution Save
                    </button>
                </div>
            </div>
        </Modal>
    );
};

export default ConcentrationCheckModal;
