import React, { useState } from 'react';
import Modal from '../Modal';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    exp: number;
    maxExp: number;
    onAddExp: (amount: number) => void;
    onSubtractExp: (amount: number) => void;
}

const ExpEditPopup: React.FC<Props> = ({
    isOpen,
    onClose,
    exp,
    maxExp,
    onAddExp,
    onSubtractExp,
}) => {
    const [expInput, setExpInput] = useState(0);
    const isMaxLevel = !isFinite(maxExp);
    const expPercent = isMaxLevel ? 100 : Math.min((exp / maxExp) * 100, 100);
    const overlevelPercent = isMaxLevel || exp <= maxExp ? 0 : ((exp - maxExp) / maxExp) * 100;

    const close = () => {
        setExpInput(0);
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={close}>
            <div className="db-popup-body">
                <h3 className="db-popup-title">Edit EXP</h3>
                <div className="db-popup-stat-block">
                    <span className="db-stat-label">EXP</span>
                    <div className="db-stat-progress">
                        <div className="db-progress-track">
                            <div className="db-exp-fill" style={{ width: `${expPercent}%` }}></div>
                            {overlevelPercent > 0 && (
                                <div
                                    className="db-overlevel-fill"
                                    style={{ width: `${overlevelPercent}%` }}
                                ></div>
                            )}
                        </div>
                    </div>
                    <span className="db-stat-value db-stat-value-exp">
                        {exp.toLocaleString()} / {isMaxLevel ? 'MAX' : maxExp.toLocaleString()}
                        {overlevelPercent > 0 && (
                            <span className="db-overlevel-exp-value">
                                {' '}
                                +{Math.floor(exp - maxExp)} over
                            </span>
                        )}
                    </span>
                </div>
                <div className="db-popup-controls">
                    <div className="db-control-group">
                        <label>EXP Adjustment</label>
                        <div className="db-input-group">
                            <input
                                type="number"
                                value={expInput}
                                min="0"
                                onChange={(e) => setExpInput(Number(e.target.value))}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        onAddExp(expInput);
                                        close();
                                    }
                                }}
                            />
                            <button
                                onClick={() => {
                                    onAddExp(expInput);
                                    close();
                                }}
                            >
                                Add
                            </button>
                            <button
                                onClick={() => {
                                    onSubtractExp(expInput);
                                    close();
                                }}
                            >
                                Subtract
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </Modal>
    );
};

export default ExpEditPopup;
