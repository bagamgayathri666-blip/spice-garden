
pipeline {
    agent any

    stages {
        stage('Start') {
            steps {
                echo 'Welcome to Spice Garden CI/CD'
            }
        }

        stage('Checkout') {
            steps {
                checkout scm
                echo 'GitHub source code checkout successful'
            }
        }

        stage('Pipeline Success') {
            steps {
                echo 'Jenkins Pipeline is working successfully!'
            }
        }
    }
}
